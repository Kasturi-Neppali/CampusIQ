import { Link } from 'react-router-dom';
import { GraduationCap, Users, Building2, BookOpen, FileText, CheckCircle2, CalendarCheck, Trophy, Clock, Megaphone, ClipboardList, Sparkles, ArrowRight, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useFetch from '../lib/useFetch';
import { fmtDate, relDays, timeAgo } from '../lib/format';
import { Card, CardHeader, StatCard, PageLoader, ErrorBox, EmptyState, Badge, PercentBadge, Table } from '../components/ui';
import { BarSeries, TrendArea } from '../components/Charts';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const priorityTone = { urgent: 'red', important: 'amber', normal: 'gray' };

function Notices({ notices }) {
  return (
    <Card>
      <CardHeader title="Announcements" icon={Megaphone} action={<Link to="/announcements" className="text-xs font-semibold text-brand-600 hover:underline">View all</Link>} />
      {notices.length ? (
        <ul className="divide-y divide-slate-100">
          {notices.map((n) => (
            <li key={n._id} className="px-5 py-3">
              <div className="flex items-center gap-2">
                {n.priority !== 'normal' && <Badge tone={priorityTone[n.priority]}>{n.priority}</Badge>}
                <p className="truncate text-sm font-medium text-slate-800">{n.title}</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{n.author?.name} · {timeAgo(n.createdAt)}</p>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No announcements" />}
    </Card>
  );
}

function UpcomingExams({ exams }) {
  return (
    <Card>
      <CardHeader title="Upcoming exams" icon={ClipboardList} action={<Link to="/exams" className="text-xs font-semibold text-brand-600 hover:underline">All exams</Link>} />
      {exams.length ? (
        <ul className="divide-y divide-slate-100">
          {exams.map((e) => (
            <li key={e._id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{e.course?.code} · {e.title}</p>
                <p className="text-xs text-slate-500">{fmtDate(e.date)}{e.venue ? ` · ${e.venue}` : ''}</p>
              </div>
              <Badge tone="blue">{relDays(e.date)}</Badge>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No upcoming exams" />}
    </Card>
  );
}

const HERO = {
  admin: { text: 'Here is what is happening across your campus today.', cta: 'Ask AI for a campus summary', to: '/ai' },
  faculty: { text: 'Your classes, grading queue and upcoming exams at a glance.', cta: 'Generate a quiz with AI', to: '/ai' },
  student: { text: 'Track your attendance, deadlines and results, and let AI plan your study time.', cta: 'See my AI insights', to: '/insights' },
};

function Hero({ user }) {
  const h = HERO[user.role];
  const first = user.name.replace(/^(Dr\.|Prof\.)\s*/, '').split(' ')[0];
  return (
    <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-6 shadow-xl shadow-slate-900/10 sm:p-8">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_right,black_20%,transparent_70%)]" />
      <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-brand-600/40 blur-3xl" />
      <div className="absolute -bottom-28 right-40 h-64 w-64 rounded-full bg-violet-600/30 blur-3xl" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-300">{greeting()}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Welcome back, {first} 👋</h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400 sm:text-base">{h.text}</p>
        </div>
        <Link to={h.to} className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-brand-50 md:self-auto">
          <Sparkles className="h-4 w-4 text-violet-600" /> {h.cta} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function AdminDash({ d }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={d.stats.students} icon={GraduationCap} />
        <StatCard label="Faculty" value={d.stats.faculty} icon={Users} tone="sky" />
        <StatCard label="Departments" value={d.stats.departments} icon={Building2} tone="violet" />
        <StatCard label="Courses" value={d.stats.courses} icon={BookOpen} tone="green" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Campus attendance, last 30 days" subtitle="Share of students present or late, per day" icon={CalendarCheck} />
          <div className="p-4">{d.attendanceTrend.length ? <TrendArea data={d.attendanceTrend} x="date" y="percentage" unit="%" name="Attendance" domain={[0, 100]} /> : <EmptyState title="No attendance submitted yet" text="Attendance appears once HODs submit it." />}</div>
        </Card>
        <Card>
          <CardHeader title="Attendance by department" subtitle="Dashed line marks 75%" icon={CalendarCheck}
            action={<Link to="/attendance" className="text-xs font-semibold text-brand-600 hover:underline">Details</Link>} />
          <div className="p-4">{d.deptAttendance.length ? <BarSeries data={d.deptAttendance} x="department" y="percentage" unit="%" max={100} threshold={75} name="Attendance" /> : <EmptyState title="No attendance submitted yet" />}</div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Students by department" icon={Building2} />
        <div className="p-4">{d.byDept.length ? <BarSeries data={d.byDept} x="department" y="students" name="Students" height={220} /> : <EmptyState title="No students registered yet" />}</div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <UpcomingExams exams={d.upcomingExams} />
        <Notices notices={d.notices} />
      </div>
    </>
  );
}

function FacultyDash({ d }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My courses" value={d.stats.courses} icon={BookOpen} />
        <StatCard label="Students taught" value={d.stats.students} icon={GraduationCap} tone="sky" />
        <StatCard label="Assignments" value={d.stats.assignments} icon={FileText} tone="violet" />
        <StatCard label="Awaiting grading" value={d.stats.toGrade} icon={CheckCircle2} tone={d.stats.toGrade ? 'amber' : 'green'} hint={d.stats.toGrade ? 'Submissions to review' : 'All caught up'} />
      </div>
      <div className={`grid gap-6 ${d.hodOf ? 'lg:grid-cols-3' : ''}`}>
        {d.hodOf && (
          <Card className="lg:col-span-2">
            <CardHeader title={`${d.hodOf.code} attendance by semester`} subtitle="You are the HOD · dashed line marks 75%" icon={CalendarCheck}
              action={<Link to="/attendance" className="text-xs font-semibold text-brand-600 hover:underline">Mark attendance</Link>} />
            <div className="p-4">{d.semesterAttendance.length ? <BarSeries data={d.semesterAttendance} x="semester" y="percentage" unit="%" max={100} threshold={75} name="Attendance" />
              : <EmptyState title="No attendance submitted yet" action={<Link to="/attendance" className="text-sm font-semibold text-brand-600 hover:underline">Submit today's attendance</Link>} />}</div>
          </Card>
        )}
        <Card>
          <CardHeader title="My courses" icon={BookOpen} />
          <ul className="divide-y divide-slate-100">
            {d.courses.map((c) => (
              <li key={c._id}><Link to={`/courses/${c._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50">
                <div><p className="text-sm font-medium text-slate-800">{c.code}</p><p className="text-xs text-slate-500">{c.title}</p></div>
                <Badge>{c.studentCount} students</Badge>
              </Link></li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <UpcomingExams exams={d.upcomingExams} />
        <Notices notices={d.notices} />
      </div>
    </>
  );
}

function StudentDash({ d }) {
  const low = d.stats.attendance !== null && d.stats.attendance < 75;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Enrolled courses" value={d.stats.courses} icon={BookOpen} />
        <StatCard label="Overall attendance" value={d.stats.attendance !== null ? `${d.stats.attendance}%` : '—'} icon={CalendarCheck}
          tone={d.stats.attendance === null ? 'brand' : d.stats.attendance >= 75 ? 'green' : 'rose'} hint={d.stats.attendance === null ? 'Not recorded yet' : d.stats.attendance >= 75 ? 'Above the 75% requirement' : 'Below the 75% requirement'} />
        <StatCard label="Average score" value={d.stats.averageScore !== null ? `${d.stats.averageScore}%` : '—'} icon={Trophy} tone="violet" hint="Across published results" />
        <StatCard label="Pending assignments" value={d.stats.pending} icon={Clock} tone={d.stats.pending ? 'amber' : 'green'} />
      </div>
      {low && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>Your attendance is <b>{d.stats.attendance}%</b>, below the 75% requirement. Attend upcoming classes to avoid a shortage.</p>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Attendance by month" subtitle="Dashed line marks the 75% requirement; lighter bars are below it" icon={CalendarCheck} />
          <div className="p-4">{d.attendance.length ? <BarSeries data={d.attendance} x="label" y="percentage" unit="%" max={100} threshold={75} name="Attendance" /> : <EmptyState title="No attendance yet" />}</div>
        </Card>
        <Card>
          <CardHeader title="Deadlines" icon={FileText} action={<Link to="/assignments" className="text-xs font-semibold text-brand-600 hover:underline">All</Link>} />
          {d.deadlines.length ? (
            <ul className="divide-y divide-slate-100">
              {d.deadlines.map((a) => (
                <li key={a._id}><Link to={`/assignments/${a._id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{a.title}</p><p className="text-xs text-slate-500">{a.course} · due {fmtDate(a.dueDate)}</p></div>
                  <Badge tone={a.status === 'overdue' ? 'red' : 'amber'}>{a.status === 'overdue' ? 'overdue' : relDays(a.dueDate)}</Badge>
                </Link></li>
              ))}
            </ul>
          ) : <EmptyState icon={CheckCircle2} title="You're all caught up" />}
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent results" icon={Trophy} />
          <Table rowKey={(r) => r.examId} rows={d.results.slice(-6).reverse()} empty="No published results yet" columns={[
            { key: 'course', label: 'Course' },
            { key: 'title', label: 'Exam' },
            { key: 'marks', label: 'Marks', render: (r) => `${r.marks}/${r.maxMarks}` },
            { key: 'percentage', label: 'Score', render: (r) => <PercentBadge value={r.percentage} threshold={40} /> },
          ]} />
        </Card>
        <UpcomingExams exams={d.upcomingExams} />
      </div>
      <Notices notices={d.notices} />
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch('/dashboard');
  return (
    <div className="space-y-6">
      <Hero user={user} />
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data && (
        data.role === 'admin' ? <AdminDash d={data} /> : data.role === 'faculty' ? <FacultyDash d={data} /> : <StudentDash d={data} />
      )}
    </div>
  );
}
