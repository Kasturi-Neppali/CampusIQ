import mongoose from 'mongoose';
import { Attendance, Course, Exam, Submission, Assignment } from '../models/index.js';

const oid = (id) => new mongoose.Types.ObjectId(String(id));

const pct = (attended, total) => (total ? Math.round((attended / total) * 1000) / 10 : null);
const ATTENDED = { $cond: [{ $in: ['$records.status', ['present', 'late']] }, 1, 0] };

/** One student's attendance: overall, month by month, and the most recent days. */
export async function studentAttendance(studentId) {
  const id = oid(studentId);
  const days = await Attendance.aggregate([
    { $match: { 'records.student': id } },
    { $unwind: '$records' },
    { $match: { 'records.student': id } },
    { $project: { _id: 0, date: 1, status: '$records.status' } },
    { $sort: { date: -1 } },
  ]);
  const count = (st) => days.filter((d) => d.status === st).length;
  const present = count('present'); const late = count('late'); const absent = count('absent');
  const months = {};
  for (const d of days) {
    const key = d.date.toISOString().slice(0, 7);
    months[key] ??= { month: key, total: 0, attended: 0 };
    months[key].total += 1;
    if (d.status !== 'absent') months[key].attended += 1;
  }
  const byMonth = Object.values(months).sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({
    ...m,
    label: new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    percentage: pct(m.attended, m.total),
  }));
  return { overall: pct(present + late, days.length), total: days.length, present, late, absent, byMonth, recent: days.slice(0, 15) };
}

/**
 * Attendance totals grouped by department and semester. Each student's own %
 * is worked out first, so "below75" counts students, not days.
 * `match` filters the registers (e.g. { department, date: { $gte } }).
 */
export async function attendanceByDeptSemester(match = {}) {
  return Attendance.aggregate([
    { $match: match },
    { $unwind: '$records' },
    { $group: {
      _id: { department: '$department', semester: '$semester', student: '$records.student' },
      total: { $sum: 1 }, attended: { $sum: ATTENDED },
    } },
    { $group: {
      _id: { department: '$_id.department', semester: '$_id.semester' },
      studentsMarked: { $sum: 1 }, total: { $sum: '$total' }, attended: { $sum: '$attended' },
      below75: { $sum: { $cond: [{ $lt: [{ $divide: ['$attended', '$total'] }, 0.75] }, 1, 0] } },
    } },
    { $project: { _id: 0, department: '$_id.department', semester: '$_id.semester', studentsMarked: 1, total: 1, attended: 1, below75: 1 } },
  ]);
}

/** Number of registers submitted and the latest date, per department and semester. */
export async function registerCounts(match = {}) {
  return Attendance.aggregate([
    { $match: match },
    { $group: { _id: { department: '$department', semester: '$semester' }, sessions: { $sum: 1 }, lastMarked: { $max: '$date' } } },
    { $project: { _id: 0, department: '$_id.department', semester: '$_id.semester', sessions: 1, lastMarked: 1 } },
  ]);
}

/** Each student's attendance within one department and semester. */
export async function studentRowsFor(department, semester) {
  return Attendance.aggregate([
    { $match: { department: oid(department), semester: Number(semester) } },
    { $unwind: '$records' },
    { $group: {
      _id: '$records.student',
      total: { $sum: 1 },
      present: { $sum: { $cond: [{ $eq: ['$records.status', 'present'] }, 1, 0] } },
      late: { $sum: { $cond: [{ $eq: ['$records.status', 'late'] }, 1, 0] } },
      absent: { $sum: { $cond: [{ $eq: ['$records.status', 'absent'] }, 1, 0] } },
    } },
  ]);
}

/** Daily attendance % (registers combined) since a date. */
export async function dailyTrend(match = {}) {
  const rows = await Attendance.aggregate([
    { $match: match },
    { $unwind: '$records' },
    { $group: { _id: '$date', total: { $sum: 1 }, attended: { $sum: ATTENDED } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({ date: r._id.toISOString().slice(0, 10), percentage: pct(r.attended, r.total) }));
}

export { pct };

/** Published exam results for one student, as percentages. */
export async function studentResults(studentId) {
  const exams = await Exam.find({ resultsPublished: true, 'results.student': studentId })
    .populate('course', 'code title').sort({ date: 1 }).lean();
  return exams.map((e) => {
    const r = e.results.find((x) => String(x.student) === String(studentId));
    return { examId: e._id, title: e.title, type: e.type, course: e.course?.code, courseTitle: e.course?.title,
      date: e.date, marks: r.marks, maxMarks: e.maxMarks, percentage: Math.round((r.marks / e.maxMarks) * 1000) / 10, remarks: r.remarks };
  });
}

/** Assignment status (submitted / pending / overdue) for one student. */
export async function studentAssignments(studentId) {
  const courseIds = (await Course.find({ students: studentId }).select('_id')).map((c) => c._id);
  const assignments = await Assignment.find({ course: { $in: courseIds } }).populate('course', 'code title').sort({ dueDate: 1 }).lean();
  const subs = await Submission.find({ student: studentId }).lean();
  const now = new Date();
  return assignments.map((a) => {
    const s = subs.find((x) => String(x.assignment) === String(a._id));
    return { ...a, submission: s || null, status: s ? s.status : a.dueDate < now ? 'overdue' : 'pending' };
  });
}

/** Everything the AI needs to reason about one student's performance. */
export async function studentProfile(student) {
  const [attendance, results, assignments] = await Promise.all([
    studentAttendance(student._id), studentResults(student._id), studentAssignments(student._id),
  ]);
  return {
    student: { name: student.name, rollNumber: student.rollNumber, semester: student.semester, department: student.department?.name },
    attendance: { overall: attendance.overall, total: attendance.total, present: attendance.present, late: attendance.late, absent: attendance.absent, byMonth: attendance.byMonth },
    results,
    assignments: assignments.map((a) => ({ title: a.title, course: a.course?.code, dueDate: a.dueDate, status: a.status,
      marks: a.submission?.marks, maxMarks: a.maxMarks })),
  };
}
