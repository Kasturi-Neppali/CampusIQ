import { Router } from 'express';
import { User, Course, Department, Assignment, Exam, Announcement, Submission } from '../models/index.js';
import { ah } from '../middleware/error.js';
import { studentAttendance, studentResults, studentAssignments, attendanceByDeptSemester, dailyTrend, pct } from '../services/analytics.js';

const r = Router();

r.get('/', ah(async (req, res) => {
  const u = req.user;
  const now = new Date();
  const notices = await Announcement.find(u.role === 'admin' ? {} : { audience: { $in: ['all', u.role] } })
    .populate('author', 'name').sort({ createdAt: -1 }).limit(5);

  if (u.role === 'admin') {
    const [students, faculty, departments, courses, byDept, depts, deptStats, attendanceTrend] = await Promise.all([
      User.countDocuments({ role: 'student' }), User.countDocuments({ role: 'faculty' }),
      Department.countDocuments(), Course.countDocuments(),
      User.aggregate([{ $match: { role: 'student' } }, { $group: { _id: '$department', n: { $sum: 1 } } },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'd' } }, { $unwind: '$d' },
        { $project: { _id: 0, department: '$d.code', students: '$n' } }, { $sort: { department: 1 } }]),
      Department.find().select('code').sort({ code: 1 }).lean(),
      attendanceByDeptSemester(),
      dailyTrend({ date: { $gte: new Date(now - 30 * 864e5) } }),
    ]);
    // Attendance % per department (only departments with submitted registers)
    const deptAttendance = depts.map((d) => {
      const st = deptStats.filter((x) => String(x.department) === String(d._id));
      const total = st.reduce((a, x) => a + x.total, 0);
      return { department: d.code, percentage: pct(st.reduce((a, x) => a + x.attended, 0), total), total };
    }).filter((x) => x.total > 0);
    const upcomingExams = await Exam.find({ date: { $gte: now } }).populate('course', 'code title').sort({ date: 1 }).limit(5).select('-results');
    return res.json({ role: 'admin', stats: { students, faculty, departments, courses }, byDept, deptAttendance, attendanceTrend, upcomingExams, notices });
  }

  if (u.role === 'faculty') {
    const courses = await Course.find({ faculty: u._id }).select('code title semester students').lean();
    const ids = courses.map((c) => c._id);
    const [assignments, upcomingExams] = await Promise.all([
      Assignment.find({ course: { $in: ids } }).select('_id').lean(),
      Exam.find({ course: { $in: ids }, date: { $gte: now } }).populate('course', 'code title').sort({ date: 1 }).limit(5).select('-results'),
    ]);
    const toGrade = await Submission.countDocuments({ assignment: { $in: assignments.map((a) => a._id) }, status: 'submitted' });
    const students = new Set(courses.flatMap((c) => c.students.map(String))).size;
    // HODs see their department's attendance by semester
    const hod = await Department.findOne({ hod: u._id }).select('name code').lean();
    let semesterAttendance = [];
    if (hod) {
      const st = await attendanceByDeptSemester({ department: hod._id });
      semesterAttendance = st.sort((a, b) => a.semester - b.semester)
        .map((x) => ({ semester: `Sem ${x.semester}`, percentage: pct(x.attended, x.total), below75: x.below75 }));
    }
    return res.json({ role: 'faculty', stats: { courses: courses.length, students, assignments: assignments.length, toGrade },
      courses: courses.map(({ students: s, ...c }) => ({ ...c, studentCount: s.length })), hodOf: hod, semesterAttendance, upcomingExams, notices });
  }

  const [attendance, results, assignments] = await Promise.all([studentAttendance(u._id), studentResults(u._id), studentAssignments(u._id)]);
  const courseIds = (await Course.find({ students: u._id }).select('_id')).map((c) => c._id);
  const upcomingExams = await Exam.find({ course: { $in: courseIds }, date: { $gte: now } }).populate('course', 'code title').sort({ date: 1 }).limit(5).select('-results');
  const avg = results.length ? Math.round((results.reduce((s, x) => s + x.percentage, 0) / results.length) * 10) / 10 : null;
  res.json({
    role: 'student',
    stats: { courses: courseIds.length, attendance: attendance.overall, averageScore: avg,
      pending: assignments.filter((a) => a.status === 'pending' || a.status === 'overdue').length },
    attendance: attendance.byMonth, results,
    deadlines: assignments.filter((a) => a.status === 'pending' || a.status === 'overdue').slice(0, 5)
      .map((a) => ({ _id: a._id, title: a.title, course: a.course?.code, dueDate: a.dueDate, status: a.status })),
    upcomingExams, notices,
  });
}));

export default r;
