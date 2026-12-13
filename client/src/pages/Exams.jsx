import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, ClipboardList, MapPin, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDateTime, relDays } from '../lib/format';
import { Card, CardHeader, Button, Input, Select, Modal, PageHeader, PageLoader, ErrorBox, EmptyState, Badge, Table, PercentBadge } from '../components/ui';

const typeTone = { 'mid-term': 'blue', 'end-term': 'violet', quiz: 'amber', lab: 'green' };

export default function Exams() {
  const { user } = useAuth();
  const staff = user.role !== 'student';
  const canManage = user.role === 'admin' || Boolean(user.hodOf);
  const { data, loading, error, reload } = useFetch('/exams');
  const { data: courses } = useFetch(canManage ? '/exams/courses' : null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api.post('/exams', { ...form, maxMarks: Number(form.maxMarks), durationMinutes: Number(form.durationMinutes) });
      toast.success('Exam scheduled'); setForm(null); reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const now = new Date();
  const upcoming = data.filter((e) => new Date(e.date) >= now);
  const past = data.filter((e) => new Date(e.date) < now).reverse();

  return (
    <>
      <PageHeader title="Exams & Results" subtitle={canManage ? (user.hodOf ? `Schedule exams and publish results for ${user.hodOf.code}. Students are notified automatically.` : 'Schedule exams and publish results. Students are notified automatically.') : staff ? 'Exams for your courses. Only your HOD can schedule exams and publish results.' : 'Your exam timetable and results'}
        actions={canManage && <Button icon={Plus} onClick={() => setForm({ title: '', course: courses?.[0]?._id || '', type: 'quiz', date: '', durationMinutes: 60, venue: '', maxMarks: 20 })}>Schedule exam</Button>} />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Upcoming" icon={ClipboardList} />
          {upcoming.length ? (
            <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
              {upcoming.map((e) => (
                <div key={e._id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between"><Badge tone={typeTone[e.type]}>{e.type}</Badge><span className="text-xs font-semibold text-brand-600">{relDays(e.date)}</span></div>
                  <p className="mt-2 font-semibold text-slate-900">{e.course.code} · {e.title}</p>
                  <p className="text-sm text-slate-500">{e.course.title}</p>
                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{fmtDateTime(e.date)} · {e.durationMinutes} min · {e.maxMarks} marks</p>
                    {e.venue && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{e.venue}</p>}
                  </div>
                  {e.canManage && <Link to={`/exams/${e._id}`} className="mt-3 inline-block text-xs font-semibold text-brand-600 hover:underline">Manage results →</Link>}
                </div>
              ))}
            </div>
          ) : <EmptyState title="No upcoming exams" />}
        </Card>
        <Card>
          <CardHeader title={staff ? 'Completed exams' : 'Results'} />
          <Table rows={past} empty="No completed exams yet" columns={staff ? [
            { key: 'course', label: 'Course', render: (e) => e.course.code },
            { key: 'title', label: 'Exam', render: (e) => <span>{e.title} <Badge tone={typeTone[e.type]}>{e.type}</Badge></span> },
            { key: 'date', label: 'Date', render: (e) => fmtDateTime(e.date) },
            { key: 'res', label: 'Results', render: (e) => <Badge tone={e.resultsPublished ? 'green' : 'amber'}>{e.resultsPublished ? `published · ${e.resultCount}` : 'not published'}</Badge> },
            { key: 'a', label: '', render: (e) => (e.canManage ? <Link to={`/exams/${e._id}`} className="text-xs font-semibold text-brand-600 hover:underline">Enter marks</Link> : null) },
          ] : [
            { key: 'course', label: 'Course', render: (e) => e.course.code },
            { key: 'title', label: 'Exam', render: (e) => <span>{e.title} <Badge tone={typeTone[e.type]}>{e.type}</Badge></span> },
            { key: 'date', label: 'Date', render: (e) => fmtDateTime(e.date) },
            { key: 'marks', label: 'Marks', render: (e) => (e.myResult ? `${e.myResult.marks}/${e.maxMarks}` : <span className="text-slate-400">awaiting</span>) },
            { key: 'pct', label: 'Score', render: (e) => (e.myResult ? <PercentBadge value={Math.round((e.myResult.marks / e.maxMarks) * 1000) / 10} threshold={40} /> : '—') },
          ]} />
        </Card>
      </div>
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title="Schedule exam"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save}>Schedule</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input className="sm:col-span-2" label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select label="Course" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} options={(courses || []).map((c) => ({ value: c._id, label: `${c.code} · ${c.title}` }))}
              hint={courses && !courses.length ? 'No courses in your department yet. The admin adds courses on the Courses page.' : undefined} />
            <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} options={['quiz', 'mid-term', 'end-term', 'lab'].map((t) => ({ value: t, label: t }))} />
            <Input label="Date & time" type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <Input label="Duration (minutes)" type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            <Input label="Venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            <Input label="Max marks" type="number" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
          </div>
        )}
      </Modal>
    </>
  );
}
