import { Router } from 'express';
import { Assignment, Course, Submission } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { studentAssignments } from '../services/analytics.js';
import { courseScope } from './courses.js';

const r = Router();

r.get('/', ah(async (req, res) => {
  if (req.user.role === 'student') return res.json(await studentAssignments(req.user._id));
  const courseIds = (await Course.find(courseScope(req.user)).select('_id')).map((c) => c._id);
  const list = await Assignment.find({ course: { $in: courseIds } }).populate('course', 'code title students').sort({ dueDate: -1 }).lean();
  const counts = await Submission.aggregate([{ $match: { assignment: { $in: list.map((a) => a._id) } } },
    { $group: { _id: '$assignment', submitted: { $sum: 1 }, graded: { $sum: { $cond: [{ $eq: ['$status', 'graded'] }, 1, 0] } } } }]);
  res.json(list.map((a) => {
    const c = counts.find((x) => String(x._id) === String(a._id));
    return { ...a, enrolled: a.course?.students?.length || 0, submitted: c?.submitted || 0, graded: c?.graded || 0,
      course: { _id: a.course?._id, code: a.course?.code, title: a.course?.title } };
  }));
}));

async function loadOwned(req) {
  const a = await Assignment.findById(req.params.id).populate('course', 'code title faculty students');
  if (!a) throw new HttpError(404, 'Assignment not found');
  if (req.user.role === 'faculty' && String(a.course.faculty) !== String(req.user._id)) throw new HttpError(403, 'Not your course');
  if (req.user.role === 'student' && !a.course.students.some((s) => String(s) === String(req.user._id))) throw new HttpError(403, 'Not enrolled');
  return a;
}

r.get('/:id', ah(async (req, res) => {
  const a = await loadOwned(req);
  const out = a.toObject();
  delete out.course.students;
  if (req.user.role === 'student') out.submission = await Submission.findOne({ assignment: a._id, student: req.user._id });
  else out.submissions = await Submission.find({ assignment: a._id }).populate('student', 'name rollNumber').sort({ submittedAt: 1 });
  res.json(out);
}));

r.post('/', allow('admin', 'faculty'), ah(async (req, res) => {
  const { title, description, course, dueDate, maxMarks } = req.body;
  if (!(await Course.exists({ _id: course, ...courseScope(req.user) }))) throw new HttpError(403, 'You cannot post to this course');
  res.status(201).json(await Assignment.create({ title, description, course, dueDate, maxMarks, createdBy: req.user._id }));
}));

r.put('/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  const a = await loadOwned(req);
  const { title, description, dueDate, maxMarks } = req.body;
  Object.assign(a, { title, description, dueDate, maxMarks });
  await a.save();
  res.json(a);
}));

r.delete('/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  const a = await loadOwned(req);
  await Submission.deleteMany({ assignment: a._id });
  await a.deleteOne();
  res.json({ message: 'Assignment deleted' });
}));

// Student submits (or resubmits before grading)
r.post('/:id/submit', allow('student'), ah(async (req, res) => {
  const a = await loadOwned(req);
  const content = (req.body.content || '').trim();
  if (!content) throw new HttpError(400, 'Submission cannot be empty');
  const existing = await Submission.findOne({ assignment: a._id, student: req.user._id });
  if (existing?.status === 'graded') throw new HttpError(400, 'This submission has already been graded');
  const sub = await Submission.findOneAndUpdate(
    { assignment: a._id, student: req.user._id },
    { content, submittedAt: new Date(), status: 'submitted' },
    { upsert: true, new: true }
  );
  res.json(sub);
}));

// Faculty grades a submission
r.put('/submissions/:subId/grade', allow('admin', 'faculty'), ah(async (req, res) => {
  const sub = await Submission.findById(req.params.subId);
  if (!sub) throw new HttpError(404, 'Submission not found');
  req.params.id = sub.assignment;
  const a = await loadOwned(req);
  const marks = Number(req.body.marks);
  if (Number.isNaN(marks) || marks < 0 || marks > a.maxMarks) throw new HttpError(400, `Marks must be between 0 and ${a.maxMarks}`);
  Object.assign(sub, { marks, feedback: req.body.feedback, status: 'graded' });
  await sub.save();
  res.json(sub);
}));

export default r;
