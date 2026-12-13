import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Course, Assignment, Exam, Announcement, Submission, User } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { BASE_SYSTEM, generateJSON, generateText, streamChat } from '../services/ai.js';
import { studentProfile } from '../services/analytics.js';
import { courseScope } from './courses.js';

const r = Router();
r.use(rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Too many AI requests. Please wait a minute.' } }));

const fmtDate = (d) => new Date(d).toDateString();

/** A compact, role-aware snapshot of campus data for the assistant. */
async function buildContext(user) {
  const now = new Date();
  const courses = await Course.find(courseScope(user)).populate('faculty', 'name').lean();
  const ids = courses.map((c) => c._id);
  const [assignments, exams, notices] = await Promise.all([
    Assignment.find({ course: { $in: ids }, dueDate: { $gte: new Date(now - 7 * 864e5) } }).populate('course', 'code').sort({ dueDate: 1 }).limit(15).lean(),
    Exam.find({ course: { $in: ids }, date: { $gte: now } }).populate('course', 'code').sort({ date: 1 }).limit(10).lean(),
    Announcement.find(user.role === 'admin' ? {} : { audience: { $in: ['all', user.role] } }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  const lines = [
    `Today: ${fmtDate(now)}`,
    `User: ${user.name} (${user.role})${user.department ? `, ${user.department.name}` : ''}${user.semester ? `, semester ${user.semester}` : ''}`,
    `Courses: ${courses.map((c) => `${c.code} ${c.title} (sem ${c.semester}, ${c.credits} credits${c.faculty ? `, by ${c.faculty.name}` : ''})`).join('; ') || 'none'}`,
    `Assignments: ${assignments.map((a) => `${a.course.code} "${a.title}" due ${fmtDate(a.dueDate)}`).join('; ') || 'none'}`,
    `Upcoming exams: ${exams.map((e) => `${e.course.code} ${e.title} (${e.type}) on ${fmtDate(e.date)}${e.venue ? ` at ${e.venue}` : ''}`).join('; ') || 'none'}`,
    `Recent announcements: ${notices.map((n) => `"${n.title}"`).join('; ') || 'none'}`,
  ];
  if (user.role === 'student') {
    const p = await studentProfile(user);
    lines.push(`Attendance (daily register kept by the HOD): overall ${p.attendance.overall ?? 'n/a'}% over ${p.attendance.total} days (present ${p.attendance.present}, late ${p.attendance.late}, absent ${p.attendance.absent}); by month: ${p.attendance.byMonth.map((m) => `${m.label} ${m.percentage}%`).join(', ') || 'none'}`);
    lines.push(`Published results: ${p.results.map((x) => `${x.course} ${x.title} ${x.marks}/${x.maxMarks}`).join('; ') || 'none'}`);
    lines.push(`Assignment status: ${p.assignments.map((a) => `${a.course} "${a.title}": ${a.status}`).join('; ') || 'none'}`);
  }
  if (user.role === 'admin') {
    const counts = await User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]);
    lines.push(`Campus totals: ${counts.map((c) => `${c.n} ${c._id}`).join(', ')}, ${courses.length} courses`);
  }
  return lines.join('\n');
}

// 1. Campus assistant chat (streamed)
r.post('/chat', ah(async (req, res) => {
  const history = Array.isArray(req.body.messages) ? req.body.messages : [];
  const messages = history.slice(-20)
    .filter((m) => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!messages.length || messages.at(-1).role !== 'user') throw new HttpError(400, 'Send at least one user message');
  const context = await buildContext(req.user);
  const roleHint = {
    student: 'Help the student plan study time, understand concepts, track deadlines and attendance, and prepare for exams. Explain concepts like a patient tutor. Encourage academic integrity: guide rather than write graded work for them.',
    faculty: 'Help the faculty member with lesson planning, question papers, rubrics, feedback, and understanding class performance.',
    admin: 'Help the administrator with campus operations, policy drafting, reports and planning.',
  }[req.user.role];
  await streamChat(res, { system: `${BASE_SYSTEM}\n\n${roleHint}\n\n<campus_data>\n${context}\n</campus_data>`, messages });
}));

// 2. Performance insights for a student (self, or by faculty/admin)
const insightSchema = {
  type: 'object', additionalProperties: false,
  required: ['summary', 'riskLevel', 'strengths', 'concerns', 'recommendations'],
  properties: {
    summary: { type: 'string' },
    riskLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
    strengths: { type: 'array', items: { type: 'string' } },
    concerns: { type: 'array', items: { type: 'string' } },
    recommendations: { type: 'array', items: { type: 'string' } },
  },
};
r.get('/insights/:studentId?', ah(async (req, res) => {
  let student = req.user;
  if (req.params.studentId && req.params.studentId !== String(req.user._id)) {
    if (req.user.role === 'student') throw new HttpError(403, 'You can only view your own insights');
    student = await User.findOne({ _id: req.params.studentId, role: 'student' }).populate('department', 'name');
    if (!student) throw new HttpError(404, 'Student not found');
  }
  if (student.role !== 'student') throw new HttpError(400, 'Insights are available for students');
  const profile = await studentProfile(student);
  const audience = req.user.role === 'student' ? 'the student (address them as "you")' : 'their faculty advisor (refer to the student by first name)';
  const insights = await generateJSON({
    prompt: `Analyse this student's academic data and write insights for ${audience}.
Attendance is a daily register for the whole semester (not per course); below 75% is a campus shortage. Base every point on the data; cite specific courses, months and figures.
riskLevel: high if attendance < 65% or average score < 40% or several overdue assignments; medium if near thresholds; otherwise low.
Give 2-4 strengths, 1-4 concerns (empty list if none), and 3-5 concrete, actionable recommendations.

<student_data>
${JSON.stringify(profile, null, 1)}
</student_data>`,
    schema: insightSchema,
  });
  res.json({ ...insights, profile });
}));

// 3. Question / quiz generator for faculty
const quizSchema = {
  type: 'object', additionalProperties: false, required: ['title', 'questions'],
  properties: {
    title: { type: 'string' },
    questions: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['type', 'question', 'options', 'answer', 'explanation', 'marks', 'bloomLevel'],
      properties: {
        type: { type: 'string', enum: ['mcq', 'short', 'long'] },
        question: { type: 'string' },
        options: { type: 'array', items: { type: 'string' } },
        answer: { type: 'string' },
        explanation: { type: 'string' },
        marks: { type: 'integer' },
        bloomLevel: { type: 'string', enum: ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'] },
      },
    } },
  },
};
r.post('/quiz', allow('faculty', 'admin'), ah(async (req, res) => {
  const { topic, count = 5, difficulty = 'medium', types = ['mcq'], courseId } = req.body;
  if (!topic?.trim()) throw new HttpError(400, 'Topic is required');
  const n = Math.min(Math.max(Number(count) || 5, 1), 20);
  const course = courseId ? await Course.findById(courseId).select('code title') : null;
  const quiz = await generateJSON({
    system: `${BASE_SYSTEM}\nYou write rigorous, unambiguous university exam questions.`,
    prompt: `Create ${n} ${difficulty}-difficulty questions on "${topic}"${course ? ` for ${course.code} ${course.title}` : ''}.
Allowed question types: ${types.join(', ')}. For mcq give exactly 4 options and set answer to the correct option text; for short/long leave options empty and give a model answer.
Mix Bloom's levels appropriate to the difficulty. Marks: mcq 1, short 2-5, long 8-10.`,
    schema: quizSchema,
    effort: 'high',
  });
  res.json(quiz);
}));

// 4. AI feedback draft on a student submission (faculty reviews before saving)
r.post('/feedback/:submissionId', allow('faculty', 'admin'), ah(async (req, res) => {
  const sub = await Submission.findById(req.params.submissionId).populate('student', 'name');
  if (!sub) throw new HttpError(404, 'Submission not found');
  const a = await Assignment.findById(sub.assignment).populate('course', 'code title faculty');
  if (req.user.role === 'faculty' && String(a.course.faculty) !== String(req.user._id)) throw new HttpError(403, 'Not your course');
  const result = await generateJSON({
    system: `${BASE_SYSTEM}\nYou are an experienced, fair teaching assistant drafting feedback for a faculty member to review.`,
    prompt: `Assignment (${a.course.code} ${a.course.title}): "${a.title}", max marks ${a.maxMarks}.
<instructions>
${a.description}
</instructions>
<submission>
${sub.content.slice(0, 30000)}
</submission>
Draft constructive feedback addressed to the student: what works, what is missing or incorrect, and how to improve. Suggest a mark out of ${a.maxMarks} with a one-line justification.`,
    schema: { type: 'object', additionalProperties: false, required: ['feedback', 'suggestedMarks', 'justification'],
      properties: { feedback: { type: 'string' }, suggestedMarks: { type: 'number' }, justification: { type: 'string' } } },
  });
  result.suggestedMarks = Math.min(Math.max(result.suggestedMarks, 0), a.maxMarks);
  sub.aiFeedback = result.feedback;
  await sub.save();
  res.json(result);
}));

// 5. Announcement writer
r.post('/announcement', allow('faculty', 'admin'), ah(async (req, res) => {
  const { points, tone = 'formal', audience = 'all' } = req.body;
  if (!points?.trim()) throw new HttpError(400, 'Describe what the announcement should say');
  const draft = await generateJSON({
    prompt: `Write a campus announcement for ${audience === 'all' ? 'students and faculty' : audience} in a ${tone} tone, from these notes:
<notes>
${points}
</notes>
Keep it under 180 words. Include every date, time and place from the notes and nothing invented. Suggest a priority.`,
    schema: { type: 'object', additionalProperties: false, required: ['title', 'body', 'priority'],
      properties: { title: { type: 'string' }, body: { type: 'string' }, priority: { type: 'string', enum: ['normal', 'important', 'urgent'] } } },
    effort: 'low',
  });
  res.json(draft);
}));

// 6. Study plan for a student
r.post('/study-plan', allow('student'), ah(async (req, res) => {
  const { goal = '', hoursPerDay = 3, days = 7 } = req.body;
  const profile = await studentProfile(req.user);
  const exams = await Exam.find({ course: { $in: (await Course.find({ students: req.user._id }).select('_id')).map((c) => c._id) }, date: { $gte: new Date() } })
    .populate('course', 'code title').sort({ date: 1 }).lean();
  const plan = await generateText({
    prompt: `Create a ${Math.min(Number(days) || 7, 30)}-day study plan starting ${fmtDate(new Date())} with about ${Math.min(Number(hoursPerDay) || 3, 12)} hours per day.
${goal ? `Student's goal: ${goal}\n` : ''}Prioritise upcoming exams, pending/overdue assignments, and courses with weak scores or low attendance.
Format: a short intro, then a Markdown table (Day | Date | Focus | Tasks), then 3-4 study tips specific to this student.
<student_data>
${JSON.stringify({ ...profile, upcomingExams: exams.map((e) => ({ course: e.course.code, title: e.title, type: e.type, date: e.date })) }, null, 1)}
</student_data>`,
  });
  res.json({ plan });
}));

export default r;
