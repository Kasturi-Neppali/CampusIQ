import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarCheck, Save, CheckCheck, Building2, Users, AlertTriangle, ArrowLeft, ClipboardCheck, History,
  BarChart3, Search, Download, UserCheck, Clock, UserX, Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDate, fmtDateTime, localDate } from '../lib/format';
import { Card, CardHeader, Button, Select, Input, PageHeader, PageLoader, ErrorBox, EmptyState, Table, PercentBadge, Badge, StatCard } from '../components/ui';
import { BarSeries, TrendArea } from '../components/Charts';

const STATUS = [
  { key: 'present', label: 'P', name: 'Present', on: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'late', label: 'L', name: 'Late', on: 'bg-amber-500 text-white border-amber-500' },
  { key: 'absent', label: 'A', name: 'Absent', on: 'bg-rose-600 text-white border-rose-600' },
];
const statusTone = { present: 'green', late: 'amber', absent: 'red' };

function BackLink({ onClick, children }) {
  return <button onClick={onClick} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{children}</button>;
}

function Meter({ value }) {
  const v = value ?? 0;
  const color = value === null || value === undefined ? 'bg-slate-200' : v >= 75 ? 'bg-emerald-500' : v >= 65 ? 'bg-amber-500' : 'bg-rose-500';
  return <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(v, 100)}%` }} /></div>;
}

// ---------------------------------------------------------------- Admin view

function DepartmentOverview({ onOpen }) {
  const { data, loading, error, reload } = useFetch('/attendance/overview');
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const noHod = data.filter((d) => !d.hod).length;
  return (
    <>
      {noHod > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{noHod} department{noHod > 1 ? 's have' : ' has'} no HOD, so no one can submit attendance there. Assign one on the <b>Departments</b> page.</p>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {data.map((d) => (
          <button key={d._id} onClick={() => onOpen(d._id)} className="text-left">
            <Card className="h-full p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-slate-200/60">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Badge tone="brand">{d.code}</Badge>
                  <p className="mt-2 font-semibold leading-snug text-slate-900">{d.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{d.hod ? <>HOD: <span className="font-medium text-slate-700">{d.hod.name}</span></> : <span className="text-amber-700">No HOD assigned</span>}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold tabular-nums text-slate-900">{d.percentage !== null ? `${d.percentage}%` : '—'}</p>
                  <p className="text-[11px] text-slate-500">attendance</p>
                </div>
              </div>
              <div className="mt-4"><Meter value={d.percentage} /></div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                <div><p className="text-lg font-bold text-slate-900">{d.students}</p><p className="text-[11px] text-slate-500">Students</p></div>
                <div><p className="text-lg font-bold text-slate-900">{d.sessions}</p><p className="text-[11px] text-slate-500">Days marked</p></div>
                <div><p className={`text-lg font-bold ${d.below75 ? 'text-rose-600' : 'text-slate-900'}`}>{d.below75}</p><p className="text-[11px] text-slate-500">Below 75%</p></div>
              </div>
              <p className="mt-3 text-[11px] text-slate-400">{d.lastMarked ? `Last submitted ${fmtDate(d.lastMarked)}` : 'No attendance submitted yet'}</p>
            </Card>
          </button>
        ))}
      </div>
    </>
  );
}

function DepartmentReport({ deptId, onOpenSemester }) {
  const { data, loading, error, reload } = useFetch(`/attendance/department/${deptId}`);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const marked = data.semesters.filter((s) => s.percentage !== null);
  return (
    <div className="space-y-6">
      <Card className="p-6">
        <Badge tone="brand">{data.department.code}</Badge>
        <h2 className="mt-2 text-xl font-bold text-slate-900">{data.department.name}</h2>
        <p className="mt-1 text-sm text-slate-500">HOD: {data.department.hod?.name || 'not assigned'}</p>
      </Card>
      {marked.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Attendance by semester" subtitle="Dashed line marks the 75% requirement" icon={BarChart3} />
            <div className="p-4"><BarSeries data={marked.map((s) => ({ ...s, label: `Sem ${s.semester}` }))} x="label" y="percentage" unit="%" max={100} threshold={75} name="Attendance" /></div>
          </Card>
          <Card>
            <CardHeader title="Daily attendance, last 30 days" icon={CalendarCheck} />
            <div className="p-4">{data.trend.length ? <TrendArea data={data.trend} x="date" y="percentage" unit="%" name="Attendance" domain={[0, 100]} /> : <EmptyState title="Nothing marked in the last 30 days" />}</div>
          </Card>
        </div>
      )}
      <Card>
        <CardHeader title="Semesters" subtitle="Select a semester to see each student" icon={Users} />
        <Table rowKey={(r) => r.semester} rows={data.semesters} empty="No students in this department yet" onRowClick={(r) => onOpenSemester(r.semester)} columns={[
          { key: 'semester', label: 'Semester', render: (r) => <span className="font-semibold text-slate-800">Semester {r.semester}</span> },
          { key: 'students', label: 'Students' },
          { key: 'sessions', label: 'Days marked' },
          { key: 'lastMarked', label: 'Last submitted', render: (r) => (r.lastMarked ? fmtDate(r.lastMarked) : <span className="text-slate-400">never</span>) },
          { key: 'percentage', label: 'Attendance', render: (r) => <PercentBadge value={r.percentage} /> },
          { key: 'below75', label: 'Below 75%', render: (r) => (r.below75 ? <Badge tone="red">{r.below75} students</Badge> : <span className="text-slate-400">—</span>) },
        ]} />
      </Card>
    </div>
  );
}

function SemesterReport({ deptId, semester }) {
  const [section, setSection] = useState('');
  const [q, setQ] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const { data, loading, error, reload } = useFetch(`/attendance/department/${deptId}/semester/${semester}${section ? `?section=${encodeURIComponent(section)}` : ''}`);
  const rows = useMemo(() => (data?.rows || [])
    .filter((r) => !q || [r.student.name, r.student.rollNumber].some((v) => v?.toLowerCase().includes(q.toLowerCase())))
    .filter((r) => !onlyLow || (r.percentage !== null && r.percentage < 75)), [data, q, onlyLow]);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const exportCsv = () => {
    const head = ['Roll number', 'Name', 'Section', 'Present', 'Late', 'Absent', 'Days', 'Attendance %'];
    const lines = rows.map((r) => [r.student.rollNumber, r.student.name, r.student.section || '', r.present, r.late, r.absent, r.total, r.percentage ?? '']);
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `attendance-${data.department.code}-sem${semester}${section ? `-${section}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card>
      <CardHeader title={`${data.department.code} · Semester ${semester}`} subtitle={`${data.sessions} day${data.sessions === 1 ? '' : 's'} marked · ${data.rows.length} students`} icon={Users}
        action={<Button size="sm" variant="secondary" icon={Download} onClick={exportCsv} disabled={!rows.length}>Download CSV</Button>} />
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or roll number"
            className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
        </div>
        {data.sections.length > 0 && <Select className="sm:w-44" value={section} onChange={(e) => setSection(e.target.value)} placeholder="All sections" options={data.sections.map((s) => ({ value: s, label: `Section ${s}` }))} />}
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="h-4 w-4 accent-brand-600" />Only below 75%</label>
      </div>
      <Table rowKey={(r) => r.student._id} rows={rows} empty={onlyLow ? 'No students below 75%' : 'No students found'} columns={[
        { key: 'roll', label: 'Roll no.', render: (r) => r.student.rollNumber || '—' },
        { key: 'name', label: 'Name', render: (r) => <span className="font-medium text-slate-800">{r.student.name}</span> },
        { key: 'section', label: 'Section', render: (r) => r.student.section || '—' },
        { key: 'present', label: 'Present', className: 'tabular-nums' },
        { key: 'late', label: 'Late', className: 'tabular-nums' },
        { key: 'absent', label: 'Absent', className: 'tabular-nums' },
        { key: 'pct', label: 'Attendance', render: (r) => <PercentBadge value={r.percentage} /> },
      ]} />
    </Card>
  );
}

/** Department → semester → students, driven by ?dept= and ?sem= in the URL. */
function Reports({ fixedDept }) {
  const [params, setParams] = useSearchParams();
  const dept = fixedDept || params.get('dept');
  const sem = params.get('sem');
  const go = (next) => setParams({ ...Object.fromEntries(params), ...next }, { replace: false });
  const drop = (...keys) => { const p = new URLSearchParams(params); keys.forEach((k) => p.delete(k)); setParams(p); };

  if (dept && sem) return <><BackLink onClick={() => drop('sem')}>Back to semesters</BackLink><SemesterReport deptId={dept} semester={sem} /></>;
  if (dept) return <>{!fixedDept && <BackLink onClick={() => drop('dept')}>All departments</BackLink>}<DepartmentReport deptId={dept} onOpenSemester={(s) => go({ sem: s })} /></>;
  return <DepartmentOverview onOpen={(id) => go({ dept: id })} />;
}

// ------------------------------------------------------------------ HOD view

function MarkAttendance({ dept, onSaved }) {
  const { data: summary } = useFetch(`/attendance/department/${dept._id}`);
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [date, setDate] = useState(localDate());
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');

  const withStudents = (summary?.semesters || []).filter((s) => s.students > 0);
  useEffect(() => { if (!semester && withStudents.length) setSemester(String(withStudents[0].semester)); }, [withStudents, semester]);

  const load = () => {
    if (!semester) return;
    setLoading(true);
    const p = new URLSearchParams({ semester, date });
    if (section) p.set('section', section);
    api.get(`/attendance/sheet?${p}`).then((r) => setSheet(r.data)).catch((e) => toast.error(errMsg(e))).finally(() => setLoading(false));
  };
  useEffect(load, [semester, section, date]); // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = (id, status) => setSheet((s) => ({ ...s, records: s.records.map((r) => (r.student._id === id ? { ...r, status } : r)) }));
  const markAll = (status) => setSheet((s) => ({ ...s, records: s.records.map((r) => ({ ...r, status })) }));
  const submit = async () => {
    setSaving(true);
    try {
      const { data } = await api.post('/attendance/sheet', { semester: Number(semester), date, records: sheet.records.map((r) => ({ student: r.student._id, status: r.status })) });
      toast.success(`Attendance submitted: ${data.present} present, ${data.late} late, ${data.absent} absent`);
      load();
      onSaved?.();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const counts = Object.fromEntries(STATUS.map((s) => [s.key, sheet?.records.filter((r) => r.status === s.key).length || 0]));
  const visible = (sheet?.records || []).filter((r) => !q || [r.student.name, r.student.rollNumber].some((v) => v?.toLowerCase().includes(q.toLowerCase())));

  if (summary && !withStudents.length) {
    return <Card><EmptyState icon={Users} title={`No students in ${dept.code} yet`} text="Students appear here once they register with your department and their semester." /></Card>;
  }

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Semester" value={semester} onChange={(e) => { setSemester(e.target.value); setSection(''); }}
            options={withStudents.map((s) => ({ value: s.semester, label: `Semester ${s.semester} (${s.students} students)` }))} />
          <Select label="Section" value={section} onChange={(e) => setSection(e.target.value)} placeholder="All sections"
            options={(sheet?.sections || []).map((s) => ({ value: s, label: `Section ${s}` }))} />
          <Input label="Date" type="date" value={date} max={localDate()} onChange={(e) => setDate(e.target.value || localDate())} />
        </div>
      </Card>

      {loading && !sheet ? <PageLoader /> : sheet && (
        <Card>
          <CardHeader icon={ClipboardCheck}
            title={`${dept.code} · Semester ${sheet.semester}${section ? ` · Section ${section}` : ''}`}
            subtitle={sheet.saved ? `Submitted by ${sheet.markedBy} · last updated ${fmtDateTime(sheet.updatedAt)}. Submitting again updates it.` : `Not yet submitted for ${new Date(`${date}T00:00:00`).toDateString()}`}
            action={<div className="flex flex-wrap items-center justify-end gap-1.5">
              {STATUS.map((s) => <Badge key={s.key} tone={statusTone[s.key]}>{s.name} {counts[s.key]}</Badge>)}
            </div>} />
          {sheet.records.length ? (
            <>
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" icon={CheckCheck} onClick={() => markAll('present')}>All present</Button>
                  <Button size="sm" variant="secondary" icon={UserX} onClick={() => markAll('absent')}>All absent</Button>
                </div>
              </div>
              <ul className="divide-y divide-slate-100">
                {visible.map((r) => (
                  <li key={r.student._id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{r.student.name}</p>
                      <p className="text-xs text-slate-500">{r.student.rollNumber || 'No roll number'}{r.student.section ? ` · Section ${r.student.section}` : ''}</p>
                    </div>
                    <div className="flex shrink-0 gap-1.5" role="radiogroup" aria-label={`Attendance for ${r.student.name}`}>
                      {STATUS.map((s) => (
                        <button key={s.key} role="radio" aria-checked={r.status === s.key} title={s.name} onClick={() => setStatus(r.student._id, s.key)}
                          className={`h-9 w-9 rounded-lg border text-sm font-bold transition ${r.status === s.key ? s.on : 'border-slate-300 text-slate-500 hover:bg-slate-50'}`}>{s.label}</button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">P = Present · L = Late (counts as attended) · A = Absent</p>
                <Button icon={Save} loading={saving} onClick={submit}>{sheet.saved ? 'Update attendance' : 'Submit attendance'}</Button>
              </div>
            </>
          ) : <EmptyState title="No students in this selection" />}
        </Card>
      )}
    </div>
  );
}

function SubmissionHistory({ refreshKey }) {
  const { data, loading, error, reload } = useFetch(`/attendance/history?k=${refreshKey}`);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  return (
    <Card>
      <CardHeader title="Recent submissions" subtitle="The last 30 registers submitted for your department" icon={History} />
      <Table rows={data} empty="No attendance submitted yet" columns={[
        { key: 'date', label: 'Date', render: (r) => <span className="font-medium text-slate-800">{fmtDate(r.date)}</span> },
        { key: 'semester', label: 'Semester', render: (r) => `Semester ${r.semester}` },
        { key: 'counts', label: 'Present / Late / Absent', render: (r) => <span className="tabular-nums">{r.present} / {r.late} / {r.absent}</span> },
        { key: 'pct', label: 'Attendance', render: (r) => <PercentBadge value={r.percentage} /> },
        { key: 'by', label: 'Submitted by', render: (r) => <span>{r.markedBy}<span className="block text-xs text-slate-500">{fmtDateTime(r.updatedAt)}</span></span> },
      ]} />
    </Card>
  );
}

function HodAttendance({ dept }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'mark';
  const [refreshKey, setRefreshKey] = useState(0);
  const tabs = [['mark', 'Mark attendance', ClipboardCheck], ['reports', 'Department report', BarChart3], ['history', 'Submissions', History]];
  return (
    <>
      <PageHeader title="Attendance" subtitle={`Submit and review daily attendance for ${dept.name}. You are the HOD.`} />
      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map(([k, l, Icon]) => (
          <button key={k} onClick={() => setParams({ tab: k })}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${tab === k ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/70'}`}>
            <Icon className="h-4 w-4" />{l}
          </button>
        ))}
      </div>
      {tab === 'mark' && <MarkAttendance dept={dept} onSaved={() => setRefreshKey((k) => k + 1)} />}
      {tab === 'reports' && <Reports fixedDept={dept._id} />}
      {tab === 'history' && <SubmissionHistory refreshKey={refreshKey} />}
    </>
  );
}

// -------------------------------------------------------------- Student view

function StudentAttendance() {
  const { data, loading, error, reload } = useFetch('/attendance/me');
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="My attendance" subtitle="Daily attendance submitted by your department's HOD. At least 75% is required." />
      {data.overall !== null && data.overall < 75 && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>Your attendance is <b>{data.overall}%</b>, below the 75% requirement. Attend regularly to avoid a shortage.</p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Overall attendance" value={data.overall !== null ? `${data.overall}%` : '—'} icon={CalendarCheck} tone={data.overall === null ? 'brand' : data.overall >= 75 ? 'green' : 'rose'} hint={`${data.total} day${data.total === 1 ? '' : 's'} recorded`} />
        <StatCard label="Present" value={data.present} icon={UserCheck} tone="green" />
        <StatCard label="Late" value={data.late} icon={Clock} tone="amber" hint="Counts as attended" />
        <StatCard label="Absent" value={data.absent} icon={UserX} tone="rose" />
      </div>
      {!data.total ? (
        <Card className="mt-6"><EmptyState icon={Info} title="No attendance recorded yet" text="Your HOD hasn't submitted attendance for your semester yet." /></Card>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader title="Attendance by month" subtitle="Dashed line marks the 75% requirement" icon={BarChart3} />
            <div className="p-4"><BarSeries data={data.byMonth} x="label" y="percentage" unit="%" max={100} threshold={75} name="Attendance" /></div>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Recent days" icon={CalendarCheck} />
            <ul className="divide-y divide-slate-100">
              {data.recent.map((d) => (
                <li key={d.date} className="flex items-center justify-between px-5 py-2.5 text-sm">
                  <span className="text-slate-700">{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
                  <Badge tone={statusTone[d.status]}>{d.status}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------- Router

export default function Attendance() {
  const { user } = useAuth();
  if (user.role === 'student') return <StudentAttendance />;
  if (user.role === 'faculty') {
    if (user.hodOf) return <HodAttendance dept={user.hodOf} />;
    if (!user.department?._id) return (
      <>
        <PageHeader title="Attendance" />
        <Card><EmptyState icon={Building2} title="You are not linked to a department" text="Ask the admin to set your department to see its attendance." /></Card>
      </>
    );
    return (
      <>
        <PageHeader title="Attendance" subtitle={`Daily attendance posted by the HOD of ${user.department.name}. View only.`} />
        <Reports fixedDept={user.department._id} />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Attendance" subtitle="Department-wise attendance submitted by each HOD. Select a department, then a semester, to see each student." />
      <Reports />
    </>
  );
}
