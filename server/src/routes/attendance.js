import { Router } from 'express';
import mongoose from 'mongoose';
import { Attendance, Department, User } from '../models/index.js';
import { ah, HttpError } from '../middleware/error.js';
import { allow, hodDepartment } from '../middleware/auth.js';
import { studentAttendance, attendanceByDeptSemester, registerCounts, studentRowsFor, dailyTrend, pct } from '../services/analytics.js';

const r = Router();
const dayStart = (d) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };
const isValidId = (id) => mongoose.isValidObjectId(id);

/** Department whose attendance a faculty member may view: the one they head, else the one they belong to. */
async function facultyDepartmentId(user) {
  const own = await hodDepartment(user);
  return own?._id || user.department?._id || null;
}

/** Department a user may view reports for: admins any, faculty their own department (HOD or not). */
async function viewableDepartment(req, deptId) {
  if (!isValidId(deptId)) throw new HttpError(400, 'Invalid department');
  if (req.user.role !== 'admin') {
    const mine = await facultyDepartmentId(req.user);
    if (!mine || String(mine) !== String(deptId)) throw new HttpError(403, 'You can only view attendance for your own department');
  }
  const d = await Department.findById(deptId).populate('hod', 'name email');
  if (!d) throw new HttpError(404, 'Department not found');
  return d;
}

/** The HOD's own department, or 403 for anyone else. */
async function requireHod(req) {
  const d = await hodDepartment(req.user);
  if (!d) throw new HttpError(403, 'Only a department HOD can submit attendance. Ask the admin to assign you as HOD.');
  return d;
}

const parseSemester = (v) => {
  const s = Number(v);
  if (!Number.isInteger(s) || s < 1 || s > 8) throw new HttpError(400, 'Choose a semester between 1 and 8');
  return s;
};

// ---- Student --------------------------------------------------------------

r.get('/me', allow('student'), ah(async (req, res) => res.json(await studentAttendance(req.user._id))));

// ---- Who am I as far as attendance is concerned ---------------------------

r.get('/context', ah(async (req, res) => {
  const d = await hodDepartment(req.user);
  res.json({ role: req.user.role, hodOf: d ? { _id: d._id, name: d.name, code: d.code } : null });
}));

// ---- Reports (admin: all departments, HOD: own department) -----------------

r.get('/overview', allow('admin', 'faculty'), ah(async (req, res) => {
  let depts;
  if (req.user.role === 'admin') depts = await Department.find().populate('hod', 'name email').sort({ name: 1 }).lean();
  else {
    const mine = await facultyDepartmentId(req.user);
    if (!mine) throw new HttpError(403, 'You are not linked to a department');
    depts = [await Department.findById(mine).populate('hod', 'name email').lean()];
  }
  const ids = depts.map((d) => d._id);
  const [stats, counts, students] = await Promise.all([
    attendanceByDeptSemester({ department: { $in: ids } }),
    registerCounts({ department: { $in: ids } }),
    User.aggregate([{ $match: { role: 'student', department: { $in: ids } } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
  ]);
  const same = (a, b) => String(a) === String(b);
  res.json(depts.map((d) => {
    const st = stats.filter((x) => same(x.department, d._id));
    const ct = counts.filter((x) => same(x.department, d._id));
    const total = st.reduce((a, x) => a + x.total, 0);
    const attended = st.reduce((a, x) => a + x.attended, 0);
    const last = ct.map((x) => x.lastMarked).sort().at(-1) || null;
    return {
      _id: d._id, code: d.code, name: d.name, hod: d.hod || null,
      students: students.find((x) => same(x._id, d._id))?.n || 0,
      sessions: ct.reduce((a, x) => a + x.sessions, 0),
      semestersMarked: ct.length,
      percentage: pct(attended, total),
      below75: st.reduce((a, x) => a + x.below75, 0),
      lastMarked: last,
    };
  }));
}));

r.get('/department/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  const d = await viewableDepartment(req, req.params.id);
  const since = new Date(Date.now() - 30 * 864e5);
  const [stats, counts, students, trend] = await Promise.all([
    attendanceByDeptSemester({ department: d._id }),
    registerCounts({ department: d._id }),
    User.aggregate([{ $match: { role: 'student', department: d._id } }, { $group: { _id: '$semester', n: { $sum: 1 } } }]),
    dailyTrend({ department: d._id, date: { $gte: dayStart(since) } }),
  ]);
  const semesters = [1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
    const st = stats.find((x) => x.semester === sem);
    const ct = counts.find((x) => x.semester === sem);
    return {
      semester: sem,
      students: students.find((x) => x._id === sem)?.n || 0,
      sessions: ct?.sessions || 0,
      lastMarked: ct?.lastMarked || null,
      percentage: st ? pct(st.attended, st.total) : null,
      below75: st?.below75 || 0,
    };
  }).filter((x) => x.students > 0 || x.sessions > 0);
  res.json({ department: { _id: d._id, code: d.code, name: d.name, hod: d.hod || null }, semesters, trend });
}));

r.get('/department/:id/semester/:sem', allow('admin', 'faculty'), ah(async (req, res) => {
  const d = await viewableDepartment(req, req.params.id);
  const semester = parseSemester(req.params.sem);
  const filter = { role: 'student', department: d._id, semester };
  if (req.query.section) filter.section = req.query.section;
  const [students, rows, sessions] = await Promise.all([
    User.find(filter).select('name rollNumber section email').sort({ rollNumber: 1, name: 1 }).lean(),
    studentRowsFor(d._id, semester),
    Attendance.countDocuments({ department: d._id, semester }),
  ]);
  const sections = await User.distinct('section', { role: 'student', department: d._id, semester });
  res.json({
    department: { _id: d._id, code: d.code, name: d.name }, semester, sessions,
    sections: sections.filter(Boolean).sort(),
    rows: students.map((s) => {
      const x = rows.find((y) => String(y._id) === String(s._id)) || { total: 0, present: 0, late: 0, absent: 0 };
      return { student: s, total: x.total, present: x.present, late: x.late, absent: x.absent, percentage: pct(x.present + x.late, x.total) };
    }),
  });
}));

// A single student's attendance (admin, or the HOD of the student's department)
r.get('/student/:id', allow('admin', 'faculty'), ah(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(400, 'Invalid student');
  const s = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!s) throw new HttpError(404, 'Student not found');
  if (req.user.role === 'faculty') await viewableDepartment(req, s.department);
  res.json(await studentAttendance(s._id));
}));

// ---- Marking (HOD only) ---------------------------------------------------

// The register for a semester on a date: existing marks, or everyone "present"
r.get('/sheet', allow('faculty'), ah(async (req, res) => {
  const d = await requireHod(req);
  const semester = parseSemester(req.query.semester);
  const date = dayStart(req.query.date || new Date());
  const filter = { role: 'student', department: d._id, semester, isActive: true };
  if (req.query.section) filter.section = req.query.section;
  const [students, sheet, sections] = await Promise.all([
    User.find(filter).select('name rollNumber section').sort({ rollNumber: 1, name: 1 }).lean(),
    Attendance.findOne({ department: d._id, semester, date }).populate('markedBy', 'name').lean(),
    User.distinct('section', { role: 'student', department: d._id, semester }),
  ]);
  const statusOf = (id) => sheet?.records.find((x) => String(x.student) === String(id))?.status;
  res.json({
    department: { _id: d._id, code: d.code, name: d.name }, semester, date,
    sections: sections.filter(Boolean).sort(),
    saved: Boolean(sheet), markedBy: sheet?.markedBy?.name || null, updatedAt: sheet?.updatedAt || null,
    records: students.map((s) => ({ student: s, status: statusOf(s._id) || 'present', marked: Boolean(statusOf(s._id)) })),
  });
}));

// Submit / update the register. Only the students sent are changed, so an HOD
// can mark one section at a time.
r.post('/sheet', allow('faculty'), ah(async (req, res) => {
  const d = await requireHod(req);
  const semester = parseSemester(req.body.semester);
  const date = dayStart(req.body.date || new Date());
  if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Invalid date');
  // Allow for time zones ahead of UTC (e.g. IST): "today" there can already be tomorrow in UTC
  if (date > dayStart(new Date(Date.now() + 14 * 3600e3))) throw new HttpError(400, 'You cannot mark attendance for a future date');
  const { records } = req.body;
  if (!Array.isArray(records) || !records.length) throw new HttpError(400, 'No students to mark');
  if (records.some((x) => !['present', 'late', 'absent'].includes(x.status))) throw new HttpError(400, 'Status must be present, late or absent');

  const ids = records.map((x) => x.student).filter(isValidId);
  const valid = new Set((await User.find({ _id: { $in: ids }, role: 'student', department: d._id, semester }).select('_id')).map((u) => String(u._id)));
  const clean = records.filter((x) => valid.has(String(x.student)));
  if (!clean.length) throw new HttpError(400, `None of these students are in ${d.code} semester ${semester}`);

  const existing = await Attendance.findOne({ department: d._id, semester, date });
  const merged = new Map((existing?.records || []).map((x) => [String(x.student), x.status]));
  for (const x of clean) merged.set(String(x.student), x.status);
  const sheet = await Attendance.findOneAndUpdate(
    { department: d._id, semester, date },
    { records: [...merged].map(([student, status]) => ({ student, status })), markedBy: req.user._id },
    { upsert: true, new: true, runValidators: true }
  );
  const counts = { present: 0, late: 0, absent: 0 };
  for (const x of sheet.records) counts[x.status] += 1;
  res.json({ message: 'Attendance submitted', saved: clean.length, ...counts });
}));

// Recently submitted registers for the HOD's department
r.get('/history', allow('faculty'), ah(async (req, res) => {
  const d = await requireHod(req);
  const filter = { department: d._id };
  if (req.query.semester) filter.semester = parseSemester(req.query.semester);
  const sheets = await Attendance.find(filter).populate('markedBy', 'name').sort({ date: -1, semester: 1 }).limit(30).lean();
  res.json(sheets.map((s) => {
    const c = { present: 0, late: 0, absent: 0 };
    for (const x of s.records) c[x.status] += 1;
    return { _id: s._id, date: s.date, semester: s.semester, total: s.records.length, ...c,
      percentage: pct(c.present + c.late, s.records.length), markedBy: s.markedBy?.name, updatedAt: s.updatedAt };
  }));
}));

export default r;
