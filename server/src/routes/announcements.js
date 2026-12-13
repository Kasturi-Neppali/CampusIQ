import { Router } from 'express';
import { Announcement } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow, adminOrHod } from '../middleware/auth.js';

const r = Router();

r.get('/', ah(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : {
    audience: { $in: ['all', req.user.role] },
    $or: [{ department: null }, { department: { $exists: false } }, { department: req.user.department?._id }],
  };
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  res.json(await Announcement.find(filter).populate('author', 'name role').populate('department', 'code').sort({ createdAt: -1 }).limit(limit));
}));

// Admin: anyone, any department. HOD: only their own department.
r.post('/', adminOrHod('post announcements'), ah(async (req, res) => {
  const { title, body, audience, priority, department } = req.body;
  const dept = req.hodDept ? req.hodDept._id : department || undefined;
  res.status(201).json(await Announcement.create({ title, body, audience, priority, department: dept, author: req.user._id }));
}));

r.delete('/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  const a = await Announcement.findById(req.params.id);
  if (!a) throw new HttpError(404, 'Announcement not found');
  if (req.user.role !== 'admin' && String(a.author) !== String(req.user._id)) throw new HttpError(403, 'You can only delete your own announcements');
  await a.deleteOne();
  res.json({ message: 'Announcement deleted' });
}));

export default r;
