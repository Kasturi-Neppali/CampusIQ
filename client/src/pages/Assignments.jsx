import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDate, relDays, toInputDateTime } from '../lib/format';
import { Card, Button, Input, Textarea, Select, Modal, PageHeader, PageLoader, ErrorBox, Table, Badge } from '../components/ui';

const statusTone = { pending: 'amber', overdue: 'red', submitted: 'blue', graded: 'green' };

export default function Assignments() {
  const { user } = useAuth();
  const staff = user.role !== 'student';
  const { data, loading, error, reload } = useFetch('/assignments');
  const { data: courses } = useFetch(staff ? '/courses' : null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');

  const save = async () => {
    setSaving(true);
    try {
      await api.post('/assignments', { ...form, maxMarks: Number(form.maxMarks) });
      toast.success('Assignment posted'); setForm(null); reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const rows = (data || []).filter((a) => filter === 'all' || a.status === filter);
  const columns = staff ? [
    { key: 'title', label: 'Assignment', render: (a) => <Link to={`/assignments/${a._id}`} className="font-medium text-slate-800 hover:text-brand-700">{a.title}</Link> },
    { key: 'course', label: 'Course', render: (a) => a.course?.code },
    { key: 'dueDate', label: 'Due', render: (a) => <span>{fmtDate(a.dueDate)}<span className="block text-xs text-slate-500">{relDays(a.dueDate)}</span></span> },
    { key: 'submitted', label: 'Submitted', render: (a) => `${a.submitted}/${a.enrolled}` },
    { key: 'graded', label: 'To grade', render: (a) => (a.submitted - a.graded ? <Badge tone="amber">{a.submitted - a.graded}</Badge> : <Badge tone="green">done</Badge>) },
  ] : [
    { key: 'title', label: 'Assignment', render: (a) => <Link to={`/assignments/${a._id}`} className="font-medium text-slate-800 hover:text-brand-700">{a.title}</Link> },
    { key: 'course', label: 'Course', render: (a) => a.course?.code },
    { key: 'dueDate', label: 'Due', render: (a) => <span>{fmtDate(a.dueDate)}<span className="block text-xs text-slate-500">{relDays(a.dueDate)}</span></span> },
    { key: 'status', label: 'Status', render: (a) => <Badge tone={statusTone[a.status]}>{a.status}</Badge> },
    { key: 'marks', label: 'Marks', render: (a) => (a.submission?.status === 'graded' ? `${a.submission.marks}/${a.maxMarks}` : '—') },
  ];

  return (
    <>
      <PageHeader title="Assignments" subtitle={staff ? 'Post assignments and review submissions' : 'Your coursework and deadlines'}
        actions={staff && <Button icon={Plus} onClick={() => setForm({ title: '', description: '', course: courses?.[0]?._id || '', dueDate: '', maxMarks: 50 })}>New assignment</Button>} />
      <Card>
        {!staff && (
          <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
            {['all', 'pending', 'overdue', 'submitted', 'graded'].map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${filter === f ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{f}</button>
            ))}
          </div>
        )}
        {loading && !data ? <PageLoader /> : error ? <div className="p-4"><ErrorBox message={error} onRetry={reload} /></div> : <Table columns={columns} rows={rows} empty="No assignments" />}
      </Card>
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title="New assignment" wide
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save} icon={FileText}>Post assignment</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Input className="sm:col-span-3" label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select label="Course" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} options={(courses || []).map((c) => ({ value: c._id, label: c.code }))} />
            <Input label="Due" type="datetime-local" min={toInputDateTime(new Date())} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            <Input label="Max marks" type="number" min={1} value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
            <Textarea className="sm:col-span-3" label="Instructions" rows={6} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        )}
      </Modal>
    </>
  );
}
