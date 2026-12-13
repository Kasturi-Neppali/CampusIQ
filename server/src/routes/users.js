import { Router } from 'express';
import { User, Course, Attendance, Exam, Submission, Department } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';

const r = Router();
const EDITABLE = ['name', 'email', 'role', 'department', 'phone', 'rollNumber', 'semester', 'section', 'employeeId', 'designation', 'isActive'];
const pick = (body) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined && body[k] !== '').map((k) => [k, body[k]]));

// List users. Admin sees everyone; faculty can list students.
r.get('/', allow('admin', 'faculty'), ah(async (req, res) => {
  const { role, department, semester, q } = req.query;
  const filter = {};
  if (req.user.role === 'faculty') filter.role = 'student';
  else if (role) filter.role = role;
  if (department) filter.department = department;
  if (semester) filter.semester = Number(semester);
  if (q) filter.$or = ['name', 'email', 'rollNumber', 'employeeId'].map((f) => ({ [f]: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));
  const users = await User.find(filter).populate('department', 'name code').sort({ role: 1, name: 1 });
  res.json(users);
}));

r.get('/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  const user = await User.findById(req.params.id).populate('department', 'name code');
  if (!user) throw new HttpError(404, 'User not found');
  const courses = await Course.find(user.role === 'faculty' ? { faculty: user._id } : { students: user._id }).select('code title semester');
  res.json({ ...user.toObject(), courses });
}));

r.post('/', allow('admin'), ah(async (req, res) => {
  const data = pick(req.body);
  data.password = req.body.password || 'campus123';
  const user = await User.create(data);
  // Auto-enrol a new student in their department's courses for their semester
  if (user.role === 'student' && user.department && user.semester) {
    await Course.updateMany({ department: user.department, semester: user.semester }, { $addToSet: { students: user._id } });
  }
  res.status(201).json(await user.populate('department', 'name code'));
}));

r.put('/:id', allow('admin'), ah(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  Object.assign(user, pick(req.body));
  if (req.body.password) user.password = req.body.password;
  await user.save();
  res.json(await user.populate('department', 'name code'));
}));

r.delete('/:id', allow('admin'), ah(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new HttpError(400, 'You cannot delete your own account');
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  // Remove everything that points at this user so no orphaned records remain
  await Promise.all([
    Course.updateMany({ students: user._id }, { $pull: { students: user._id } }),
    Course.updateMany({ faculty: user._id }, { $unset: { faculty: 1 } }),
    Attendance.updateMany({ 'records.student': user._id }, { $pull: { records: { student: user._id } } }),
    Exam.updateMany({ 'results.student': user._id }, { $pull: { results: { student: user._id } } }),
    Submission.deleteMany({ student: user._id }),
    Department.updateMany({ hod: user._id }, { $unset: { hod: 1 } }),
  ]);
  res.json({ message: 'User deleted' });
}));

export default r;
