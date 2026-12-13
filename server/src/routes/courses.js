import { Router } from 'express';
import { Course, User } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';

const r = Router();

/** Query filter limiting courses to what the current user can see. */
export function courseScope(user) {
  if (user.role === 'faculty') return { faculty: user._id };
  if (user.role === 'student') return { students: user._id };
  return {};
}

r.get('/', ah(async (req, res) => {
  const filter = courseScope(req.user);
  if (req.query.department) filter.department = req.query.department;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  const courses = await Course.find(filter).populate('department', 'name code').populate('faculty', 'name email designation').sort({ semester: 1, code: 1 }).lean();
  res.json(courses.map((c) => ({ ...c, studentCount: c.students.length, students: undefined })));
}));

r.get('/:id', ah(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, ...courseScope(req.user) })
    .populate('department', 'name code').populate('faculty', 'name email designation')
    .populate('students', 'name email rollNumber semester section');
  if (!course) throw new HttpError(404, 'Course not found');
  res.json(course);
}));

r.post('/', allow('admin'), ah(async (req, res) => {
  const { code, title, description, credits, semester, department, faculty, autoEnroll = true } = req.body;
  const course = await Course.create({ code, title, description, credits, semester, department, faculty: faculty || undefined });
  if (autoEnroll) {
    const students = await User.find({ role: 'student', department, semester }).select('_id');
    course.students = students.map((s) => s._id);
    await course.save();
  }
  res.status(201).json(course);
}));

r.put('/:id', allow('admin'), ah(async (req, res) => {
  const { code, title, description, credits, semester, department, faculty, students } = req.body;
  const update = { code, title, description, credits, semester, department, faculty: faculty || null };
  if (Array.isArray(students)) update.students = students;
  const course = await Course.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!course) throw new HttpError(404, 'Course not found');
  res.json(course);
}));

r.delete('/:id', allow('admin'), ah(async (req, res) => {
  await Course.findByIdAndDelete(req.params.id);
  res.json({ message: 'Course deleted' });
}));

export default r;
