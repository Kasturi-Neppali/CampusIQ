import { Router } from 'express';
import crypto from 'node:crypto';
import { User, Department, Course } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { protect, signToken } from '../middleware/auth.js';

const r = Router();

/** User as sent to the app: no password, plus the department they head (HOD), if any. */
async function userPayload(user) {
  const obj = user.toObject();
  delete obj.password;
  const d = user.role === 'faculty' ? await Department.findOne({ hod: user._id }).select('name code') : null;
  obj.hodOf = d ? { _id: d._id, name: d.name, code: d.code } : null;
  return obj;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sameSecret = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Public list of departments for the registration form
r.get('/departments', ah(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await Department.find().select('name code').sort({ name: 1 }));
}));

// Self-registration. Students and faculty can sign up freely; admin sign-up
// needs ADMIN_REGISTRATION_CODE from server/.env (disabled if it is not set).
r.post('/register', ah(async (req, res) => {
  const { name, email, password, role, department, semester, section, rollNumber, employeeId, designation, phone, adminCode } = req.body;
  if (!name?.trim()) throw new HttpError(400, 'Full name is required');
  if (!EMAIL_RE.test(email || '')) throw new HttpError(400, 'Enter a valid email address');
  if (!password || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (!['student', 'faculty', 'admin'].includes(role)) throw new HttpError(400, 'Choose a role: student, faculty or admin');

  if (role === 'admin') {
    const code = process.env.ADMIN_REGISTRATION_CODE;
    if (!code) throw new HttpError(403, 'Admin registration is disabled. Ask an existing administrator to create your account.');
    if (!sameSecret(adminCode || '', code)) throw new HttpError(403, 'Invalid admin access code');
  } else {
    if (!department || !(await Department.exists({ _id: department }))) throw new HttpError(400, 'Select your department');
  }
  if (role === 'student') {
    const sem = Number(semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) throw new HttpError(400, 'Select your semester (1–8)');
    if (!rollNumber?.trim()) throw new HttpError(400, 'Roll number is required');
  }
  if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists. Please sign in.');

  const data = { name: name.trim(), email, password, role, ...(phone && { phone }) };
  if (role !== 'admin') data.department = department;
  if (role === 'student') Object.assign(data, { semester: Number(semester), rollNumber: rollNumber.trim(), ...(section?.trim() && { section: section.trim() }) });
  if (role === 'faculty') Object.assign(data, { ...(employeeId?.trim() && { employeeId: employeeId.trim() }), ...(designation && { designation }) });

  const user = await User.create(data);
  if (role === 'student') {
    await Course.updateMany({ department: user.department, semester: user.semester }, { $addToSet: { students: user._id } });
  }
  await user.populate('department', 'name code');
  res.status(201).json({ token: signToken(user), user: await userPayload(user) });
}));

r.post('/login', ah(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new HttpError(401, 'Invalid email or password');
  if (!user.isActive) throw new HttpError(403, 'Account is disabled. Contact the administrator.');
  await user.populate('department', 'name code');
  res.json({ token: signToken(user), user: await userPayload(user) });
}));

r.get('/me', protect, ah(async (req, res) => res.json(await userPayload(req.user))));

r.patch('/me', protect, ah(async (req, res) => {
  const { name, phone, avatarColor } = req.body;
  Object.assign(req.user, { ...(name && { name }), ...(phone !== undefined && { phone }), ...(avatarColor && { avatarColor }) });
  await req.user.save();
  res.json(await userPayload(req.user));
}));

r.post('/change-password', protect, ah(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword || ''))) throw new HttpError(400, 'Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
}));

export default r;
