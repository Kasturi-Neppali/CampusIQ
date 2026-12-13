import { Router } from 'express';
import { Department, User, Course } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';

const r = Router();

r.get('/', ah(async (_req, res) => {
  const depts = await Department.find().populate('hod', 'name email').sort({ name: 1 }).lean();
  const counts = await User.aggregate([{ $match: { department: { $ne: null } } }, { $group: { _id: { d: '$department', r: '$role' }, n: { $sum: 1 } } }]);
  const courseCounts = await Course.aggregate([{ $group: { _id: '$department', n: { $sum: 1 } } }]);
  for (const d of depts) {
    d.students = counts.find((c) => String(c._id.d) === String(d._id) && c._id.r === 'student')?.n || 0;
    d.faculty = counts.find((c) => String(c._id.d) === String(d._id) && c._id.r === 'faculty')?.n || 0;
    d.courses = courseCounts.find((c) => String(c._id) === String(d._id))?.n || 0;
  }
  res.json(depts);
}));

/** An HOD must be an active faculty member of that department and head no other department. */
async function checkHod(hod, departmentId) {
  if (!hod) return;
  const f = await User.findOne({ _id: hod, role: 'faculty' });
  if (!f) throw new HttpError(400, 'The HOD must be a faculty member');
  if (!f.isActive) throw new HttpError(400, `${f.name}'s account is inactive`);
  if (departmentId && String(f.department) !== String(departmentId)) throw new HttpError(400, `${f.name} belongs to a different department. Choose a faculty member of this department.`);
  const other = await Department.findOne({ hod, ...(departmentId && { _id: { $ne: departmentId } }) });
  if (other) throw new HttpError(400, `${f.name} is already HOD of ${other.code}`);
}

/** Faculty who can be made HOD of this department: active faculty of the same department only (never students). */
r.get('/:id/hod-candidates', allow('admin'), ah(async (req, res) => {
  const dept = await Department.findById(req.params.id).lean();
  if (!dept) throw new HttpError(404, 'Department not found');
  const taken = (await Department.find({ hod: { $ne: null }, _id: { $ne: dept._id } }, 'hod code').lean());
  const faculty = await User.find({ role: 'faculty', department: dept._id, isActive: true }, 'name designation employeeId email').sort({ name: 1 }).lean();
  res.set('Cache-Control', 'no-store');
  res.json(faculty.map((f) => ({ ...f, hodOf: taken.find((t) => String(t.hod) === String(f._id))?.code || null })));
}));

r.post('/', allow('admin'), ah(async (req, res) => {
  const { name, code, description, hod } = req.body;
  if (hod) throw new HttpError(400, 'Create the department first, then assign an HOD from its faculty');
  res.status(201).json(await Department.create({ name, code, description }));
}));

r.put('/:id', allow('admin'), ah(async (req, res) => {
  const { name, code, description, hod } = req.body;
  await checkHod(hod, req.params.id);
  const d = await Department.findByIdAndUpdate(req.params.id, { name, code, description, hod: hod || null }, { new: true, runValidators: true });
  if (!d) throw new HttpError(404, 'Department not found');
  res.json(d);
}));

r.delete('/:id', allow('admin'), ah(async (req, res) => {
  if (await Course.exists({ department: req.params.id })) throw new HttpError(400, 'Remove or move this department\'s courses first');
  await Department.findByIdAndDelete(req.params.id);
  res.json({ message: 'Department deleted' });
}));

export default r;
