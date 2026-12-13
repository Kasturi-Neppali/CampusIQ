import { Router } from 'express';
import { Exam, Course, Announcement } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow, adminOrHod, hodDepartment } from '../middleware/auth.js';
import { studentResults } from '../services/analytics.js';
import { courseScope } from './courses.js';

const r = Router();
const MANAGE = 'schedule exams and publish results';

/** Courses whose exams a manager (admin / HOD) controls: admin all, HOD every course of their department. */
const manageScope = (req) => (req.hodDept ? { department: req.hodDept._id } : {});

/** Tell the course's department students about an exam event. Failure here never blocks the main action. */
async function notify(req, course, title, body, priority = 'important') {
  try {
    await Announcement.create({ title, body, audience: 'student', priority, department: course.department, author: req.user._id });
  } catch (e) { console.error('exam notification failed:', e.message); }
}
const when = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

r.get('/', ah(async (req, res) => {
  let scope = courseScope(req.user);
  const hod = await hodDepartment(req.user);
  if (hod) scope = { $or: [scope, { department: hod._id }] };
  const courseIds = (await Course.find(scope).select('_id')).map((c) => c._id);
  const exams = await Exam.find({ course: { $in: courseIds } }).populate('course', 'code title department').sort({ date: 1 }).lean();
  if (req.user.role === 'student') {
    return res.json(exams.map(({ results, ...e }) => {
      const mine = e.resultsPublished ? results.find((x) => String(x.student) === String(req.user._id)) : null;
      return { ...e, myResult: mine || null };
    }));
  }
  const canManage = (e) => req.user.role === 'admin' || (hod && String(e.course.department) === String(hod._id));
  res.json(exams.map(({ results, ...e }) => ({ ...e, resultCount: results.length, canManage: Boolean(canManage(e)) })));
}));

r.get('/results/me', allow('student'), ah(async (req, res) => res.json(await studentResults(req.user._id))));

// Courses the admin / HOD can schedule exams for
r.get('/courses', adminOrHod(MANAGE), ah(async (req, res) => {
  res.json(await Course.find(manageScope(req)).select('code title semester department').populate('department', 'code').sort({ code: 1 }));
}));

async function loadManaged(req) {
  const exam = await Exam.findById(req.params.id);
  if (!exam) throw new HttpError(404, 'Exam not found');
  if (!(await Course.exists({ _id: exam.course, ...manageScope(req) }))) throw new HttpError(403, 'This exam belongs to another department');
  return exam;
}

// Exam with roster for entering marks
r.get('/:id', adminOrHod(MANAGE), ah(async (req, res) => {
  const exam = await loadManaged(req);
  const course = await Course.findById(exam.course).populate('students', 'name rollNumber');
  const roster = course.students.sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || '')).map((s) => {
    const r0 = exam.results.find((x) => String(x.student) === String(s._id));
    return { student: s, marks: r0?.marks ?? '', remarks: r0?.remarks || '' };
  });
  res.json({ ...exam.toObject(), course: { _id: course._id, code: course.code, title: course.title }, roster });
}));

r.post('/', adminOrHod(MANAGE), ah(async (req, res) => {
  const { title, course, type, date, durationMinutes, venue, maxMarks } = req.body;
  const c = await Course.findOne({ _id: course, ...manageScope(req) });
  if (!c) throw new HttpError(403, 'You can only schedule exams for courses in your department');
  const exam = await Exam.create({ title, course, type, date, durationMinutes, venue, maxMarks });
  await notify(req, c, `Exam scheduled: ${c.code} · ${exam.title}`,
    `${c.code} ${c.title}: ${exam.title} (${exam.type}) on ${when(exam.date)}, ${exam.durationMinutes} minutes, ${exam.maxMarks} marks${exam.venue ? `, venue ${exam.venue}` : ''}.`);
  res.status(201).json(exam);
}));

r.put('/:id', adminOrHod(MANAGE), ah(async (req, res) => {
  const exam = await loadManaged(req);
  const { title, type, date, durationMinutes, venue, maxMarks } = req.body;
  Object.assign(exam, { title, type, date, durationMinutes, venue, maxMarks });
  await exam.save();
  res.json(exam);
}));

r.put('/:id/results', adminOrHod(MANAGE), ah(async (req, res) => {
  const exam = await loadManaged(req);
  const { results = [], publish } = req.body;
  const bad = results.find((x) => x.marks !== '' && (Number(x.marks) < 0 || Number(x.marks) > exam.maxMarks));
  if (bad) throw new HttpError(400, `Marks must be between 0 and ${exam.maxMarks}`);
  exam.results = results.filter((x) => x.marks !== '' && x.marks !== null && x.marks !== undefined)
    .map((x) => ({ student: x.student, marks: Number(x.marks), remarks: x.remarks }));
  const wasPublished = exam.resultsPublished;
  if (publish !== undefined) exam.resultsPublished = Boolean(publish);
  await exam.save();
  if (exam.resultsPublished && !wasPublished) {
    const c = await Course.findById(exam.course);
    await notify(req, c, `Results published: ${c.code} · ${exam.title}`,
      `Results for ${c.code} ${c.title} – ${exam.title} are out. Open Exams & Results to see your marks.`, 'normal');
  }
  res.json({ message: 'Results saved', resultsPublished: exam.resultsPublished, count: exam.results.length });
}));

r.delete('/:id', adminOrHod(MANAGE), ah(async (req, res) => {
  const exam = await loadManaged(req);
  await exam.deleteOne();
  res.json({ message: 'Exam deleted' });
}));

export default r;
