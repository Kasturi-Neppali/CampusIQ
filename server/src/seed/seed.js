import mongoose from 'mongoose';
import { User, Department, Course, Attendance, Assignment, Submission, Exam, Announcement } from '../models/index.js';
import { ensureDepartments } from './departments.js';

// Deterministic pseudo-random numbers so demo data is the same every run
let s = 42;
const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const day = (offset) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + offset); return d; };

const FIRST = ['Aarav', 'Diya', 'Vihaan', 'Ananya', 'Arjun', 'Isha', 'Kabir', 'Meera', 'Rohan', 'Saanvi', 'Aditya', 'Kavya',
  'Reyansh', 'Priya', 'Karthik', 'Sneha', 'Rahul', 'Pooja', 'Nikhil', 'Lakshmi', 'Siddharth', 'Neha', 'Varun', 'Divya'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Patel', 'Nair', 'Rao', 'Gupta', 'Menon', 'Verma', 'Kumar', 'Joshi', 'Das'];
const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

export async function seed({ reset = false } = {}) {
  if (reset) await mongoose.connection.db.dropDatabase();
  if (await User.exists({})) return;
  console.log('Seeding demo data...');

  await ensureDepartments();
  const [cse, ece, me] = await Promise.all(['CSE', 'ECE', 'ME'].map((code) => Department.findOne({ code })));

  await User.create({ name: 'Dr. Ramesh Kulkarni', email: 'admin@smartcampus.edu', password: 'admin123', role: 'admin', designation: 'Registrar', avatarColor: '#4f46e5' });

  const facultyData = [
    ['Dr. Anjali Mehta', 'anjali.mehta', cse, 'Professor & HoD'], ['Prof. Suresh Babu', 'suresh.babu', cse, 'Associate Professor'],
    ['Dr. Farah Khan', 'farah.khan', cse, 'Assistant Professor'], ['Dr. Venkat Rao', 'venkat.rao', ece, 'Professor & HoD'],
    ['Prof. Lata Pillai', 'lata.pillai', ece, 'Assistant Professor'], ['Dr. Harish Gowda', 'harish.gowda', me, 'Professor & HoD'],
  ];
  const faculty = [];
  for (const [i, [name, handle, dept, designation]] of facultyData.entries()) {
    faculty.push(await User.create({ name, email: `${handle}@smartcampus.edu`, password: i === 0 ? 'faculty123' : 'campus123', role: 'faculty',
      department: dept._id, designation, employeeId: `FAC${String(101 + i)}`, avatarColor: COLORS[i % COLORS.length] }));
  }
  cse.hod = faculty[0]._id; ece.hod = faculty[3]._id; me.hod = faculty[5]._id;
  await Promise.all([cse.save(), ece.save(), me.save()]);

  // Students: CSE sem 5 (14), ECE sem 5 (8), ME sem 3 (6)
  const groups = [[cse, 5, 14], [ece, 5, 8], [me, 3, 6]];
  const students = [];
  let n = 0;
  for (const [dept, sem, count] of groups) {
    for (let i = 0; i < count; i += 1) {
      const name = `${FIRST[n % FIRST.length]} ${LAST[(n * 7 + Math.floor(n / FIRST.length)) % LAST.length]}`;
      const email = n === 0 ? 'student@smartcampus.edu' : `${name.toLowerCase().replace(' ', '.')}${n}@smartcampus.edu`;
      students.push(await User.create({ name, email, password: n === 0 ? 'student123' : 'campus123', role: 'student', department: dept._id,
        semester: sem, section: i % 2 ? 'B' : 'A', rollNumber: `22${dept.code}${String(i + 1).padStart(3, '0')}`, avatarColor: COLORS[n % COLORS.length] }));
      n += 1;
    }
  }
  const studentsOf = (dept, sem) => students.filter((x) => String(x.department) === String(dept._id) && x.semester === sem).map((x) => x._id);

  const courseData = [
    ['CS501', 'Machine Learning', cse, 5, faculty[0], 4, 'Supervised and unsupervised learning, model evaluation, neural networks.'],
    ['CS502', 'Database Management Systems', cse, 5, faculty[1], 4, 'Relational model, SQL, normalisation, transactions, NoSQL.'],
    ['CS503', 'Computer Networks', cse, 5, faculty[2], 3, 'OSI/TCP-IP layers, routing, congestion control, network security.'],
    ['CS504', 'Full Stack Web Development', cse, 5, faculty[1], 3, 'MERN stack, REST APIs, authentication, deployment.'],
    ['EC501', 'Digital Signal Processing', ece, 5, faculty[3], 4, 'Sampling, DFT/FFT, FIR and IIR filter design.'],
    ['EC502', 'VLSI Design', ece, 5, faculty[4], 3, 'CMOS logic, layout, timing and low-power design.'],
    ['ME301', 'Thermodynamics', me, 3, faculty[5], 4, 'Laws of thermodynamics, cycles, entropy.'],
  ];
  const courses = await Course.create(courseData.map(([code, title, dept, sem, fac, credits, description]) => ({
    code, title, department: dept._id, semester: sem, faculty: fac._id, credits, description, students: studentsOf(dept, sem) })));

  // Each student gets a "diligence" score so their data is internally consistent
  const diligence = new Map(students.map((st, i) => [String(st._id), i === 0 ? 0.82 : i % 9 === 4 ? 0.45 : 0.6 + rand() * 0.38]));

  // Daily registers for the past 30 weekdays, submitted by each department's HOD
  const sheets = [];
  for (const [dept, sem] of groups) {
    const roster = studentsOf(dept, sem);
    for (let off = -30; off < 0; off += 1) {
      const d = day(off);
      if ([0, 6].includes(d.getUTCDay())) continue;
      sheets.push({ department: dept._id, semester: sem, date: d, markedBy: dept.hod, records: roster.map((st) => {
        const r = rand(); const p = diligence.get(String(st));
        return { student: st, status: r < p ? 'present' : r < p + 0.05 ? 'late' : 'absent' };
      }) });
    }
  }
  await Attendance.insertMany(sheets);

  // Assignments with submissions
  const assignmentData = [
    [0, 'Linear Regression from Scratch', 'Implement linear regression with gradient descent in Python without ML libraries. Report the loss curve and compare with the closed-form solution.', -12, 50],
    [0, 'Decision Tree Case Study', 'Train a decision tree on a dataset of your choice. Explain overfitting and how pruning helps, with metrics.', 5, 50],
    [1, 'ER Diagram & Normalisation', 'Design an ER diagram for a library system and normalise the schema to 3NF. Justify each step.', -8, 40],
    [1, 'SQL Query Practice', 'Write 10 SQL queries covering joins, GROUP BY, subqueries and window functions on the provided schema.', 3, 30],
    [2, 'Subnetting Worksheet', 'Solve the 8 subnetting problems and explain CIDR aggregation with an example.', -5, 25],
    [3, 'REST API with Express', 'Build a CRUD REST API with Express and MongoDB including JWT authentication. Submit your repository link and a short write-up.', 9, 100],
    [4, 'FIR Filter Design', 'Design a low-pass FIR filter using the window method and plot its frequency response.', -6, 50],
    [5, 'CMOS Inverter Analysis', 'Derive the VTC of a CMOS inverter and calculate noise margins for the given parameters.', 4, 40],
    [6, 'Carnot Cycle Problems', 'Solve the problem set on Carnot and Rankine cycles. Show all steps.', -4, 30],
  ];
  const sampleAnswers = [
    'I implemented the solution step by step. First I prepared the data, then derived the update rules, and finally validated the results against the expected output. The loss decreased steadily and the final error was low. I also discussed limitations and possible improvements.',
    'My approach: identify entities and relationships, then apply normalisation rules. I explained each functional dependency and why the decomposition is lossless. A few edge cases are discussed at the end.',
    'Solution attached in the write-up. I covered every part of the question, compared two approaches and included plots and a short conclusion.',
  ];
  for (const [ci, title, description, due, maxMarks] of assignmentData) {
    const c = courses[ci];
    const a = await Assignment.create({ title, description, course: c._id, createdBy: c.faculty, dueDate: day(due), maxMarks });
    const subs = [];
    for (const st of c.students) {
      const p = diligence.get(String(st));
      if (rand() > (due < 0 ? p + 0.1 : p - 0.35)) continue;
      const graded = due < 0 && rand() < 0.7;
      subs.push({ assignment: a._id, student: st, content: pick(sampleAnswers), submittedAt: day(Math.min(due, 0) - 1),
        ...(graded && { status: 'graded', marks: Math.round(maxMarks * Math.min(1, p * (0.75 + rand() * 0.35))), feedback: 'Good work. Explain your reasoning in more depth next time.' }) });
    }
    await Submission.insertMany(subs);
  }

  // Exams: past mid-terms with published results, upcoming end-terms
  for (const [ci, c] of courses.entries()) {
    await Exam.create({ title: 'Mid-Term Examination', course: c._id, type: 'mid-term', date: day(-20 + ci), durationMinutes: 90,
      venue: `Block ${'ABC'[ci % 3]} - Hall ${101 + ci}`, maxMarks: 50, resultsPublished: true,
      results: c.students.map((st) => { const p = diligence.get(String(st)); return { student: st, marks: Math.round(50 * Math.min(1, p * (0.7 + rand() * 0.4))) }; }) });
    await Exam.create({ title: 'Quiz 2', course: c._id, type: 'quiz', date: day(3 + ci), durationMinutes: 30, venue: 'Online (LMS)', maxMarks: 20 });
    await Exam.create({ title: 'End-Term Examination', course: c._id, type: 'end-term', date: day(24 + ci * 2), durationMinutes: 180,
      venue: `Main Exam Hall ${1 + (ci % 3)}`, maxMarks: 100 });
  }

  const admin = await User.findOne({ role: 'admin' });
  await Announcement.create([
    { title: 'End-Term Examination Schedule Released', body: 'The end-term examination timetable for all semesters is now available under Exams. Hall tickets will be issued one week before the first exam. Students with attendance below 75% must meet their HoD.', audience: 'all', priority: 'important', author: admin._id },
    { title: 'TechFest 2026 – Call for Volunteers', body: 'SmartCampus TechFest runs next month. Students interested in volunteering for hackathon, robotics or AI tracks can register with the student council by Friday.', audience: 'student', priority: 'normal', author: admin._id },
    { title: 'Faculty Development Program on Generative AI', body: 'A 3-day FDP on using Generative AI in teaching and assessment will be held in the Seminar Hall. All faculty are encouraged to attend.', audience: 'faculty', priority: 'normal', author: admin._id },
    { title: 'ML Lab moved to Lab 3', body: 'From this week, CS501 Machine Learning lab sessions will be held in Lab 3 (Block A, 2nd floor).', audience: 'student', department: cse._id, priority: 'urgent', author: faculty[0]._id },
  ]);
  console.log('Demo data ready. Logins: admin@smartcampus.edu/admin123, anjali.mehta@smartcampus.edu/faculty123, student@smartcampus.edu/student123');
}
