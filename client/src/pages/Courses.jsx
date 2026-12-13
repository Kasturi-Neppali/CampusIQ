import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, BookOpen, Users, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { Card, Button, Input, Textarea, Select, Modal, PageHeader, PageLoader, ErrorBox, EmptyState, Badge } from '../components/ui';

const blank = { code: '', title: '', description: '', credits: 3, semester: 1, department: '', faculty: '' };

export default function Courses() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const { data, loading, error, reload } = useFetch('/courses');
  const { data: depts } = useFetch(isAdmin ? '/departments' : null);
  const { data: faculty } = useFetch(isAdmin ? '/users?role=faculty' : null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form, credits: Number(form.credits), semester: Number(form.semester) };
      if (form._id) await api.put(`/courses/${form._id}`, body); else await api.post('/courses', body);
      toast.success('Course saved'); setForm(null); reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.code} ${c.title}?`)) return;
    try { await api.delete(`/courses/${c._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title={isAdmin ? 'Courses' : 'My courses'} subtitle={isAdmin ? 'All courses offered across departments' : user.role === 'faculty' ? 'Courses you teach' : 'Courses you are enrolled in'}
        actions={isAdmin && <Button icon={Plus} onClick={() => setForm(blank)}>Add course</Button>} />
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data.length ? <Card><EmptyState icon={BookOpen} title="No courses yet" /></Card> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((c) => (
            <Card key={c._id} className="group flex flex-col p-5 transition hover:shadow-md">
              <div className="flex items-start justify-between">
                <Badge tone="brand">{c.code}</Badge>
                <div className="flex items-center gap-1">
                  <Badge>Sem {c.semester}</Badge><Badge>{c.credits} cr</Badge>
                  {isAdmin && <>
                    <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit" onClick={() => setForm({ ...c, department: c.department?._id, faculty: c.faculty?._id || '' })} />
                    <Button size="sm" variant="ghost" icon={Trash2} aria-label="Delete" className="text-rose-600" onClick={() => remove(c)} />
                  </>}
                </div>
              </div>
              <Link to={`/courses/${c._id}`} className="mt-3 font-semibold text-slate-900 hover:text-brand-700">{c.title}</Link>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500">{c.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>{c.faculty?.name || 'No faculty assigned'}</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{c.studentCount}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? 'Edit course' : 'Add course'}
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Course code" value={form.code} onChange={set('code')} />
            <Input label="Title" value={form.title} onChange={set('title')} />
            <Select label="Department" value={form.department} onChange={set('department')} placeholder="Select" options={(depts || []).map((d) => ({ value: d._id, label: d.code }))} />
            <Select label="Faculty" value={form.faculty} onChange={set('faculty')} placeholder="Unassigned" options={(faculty || []).map((f) => ({ value: f._id, label: f.name }))} />
            <Select label="Semester" value={form.semester} onChange={set('semester')} options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: s, label: `Semester ${s}` }))} />
            <Input label="Credits" type="number" min={1} max={6} value={form.credits} onChange={set('credits')} />
            <Textarea className="sm:col-span-2" label="Description" rows={3} value={form.description || ''} onChange={set('description')} />
            {!form._id && <p className="text-xs text-slate-500 sm:col-span-2">Students of this department and semester are enrolled automatically.</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
