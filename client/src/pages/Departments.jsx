import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Building2, GraduationCap, Users, BookOpen } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { Card, Button, Input, Textarea, Select, Modal, PageHeader, PageLoader, ErrorBox, EmptyState } from '../components/ui';

export default function Departments() {
  const { data, loading, error, reload } = useFetch('/departments');
  const [form, setForm] = useState(null);
  const { data: candidates, loading: loadingCandidates } = useFetch(form?._id ? `/departments/${form._id}/hod-candidates` : null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      if (form._id) await api.put(`/departments/${form._id}`, form); else await api.post('/departments', form);
      toast.success('Department saved'); setForm(null); reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  const remove = async (d) => {
    if (!window.confirm(`Delete ${d.name}?`)) return;
    try { await api.delete(`/departments/${d._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title="Departments" subtitle="Academic departments and their heads"
        actions={<Button icon={Plus} onClick={() => setForm({ name: '', code: '', description: '', hod: '' })}>Add department</Button>} />
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data.length ? <Card><EmptyState icon={Building2} title="No departments yet" /></Card> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((d) => (
            <Card key={d._id} className="flex flex-col p-5">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-700">{d.code}</div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit" onClick={() => setForm({ ...d, hod: d.hod?._id || '' })} />
                  <Button size="sm" variant="ghost" icon={Trash2} aria-label="Delete" className="text-rose-600" onClick={() => remove(d)} />
                </div>
              </div>
              <h3 className="mt-3 font-semibold text-slate-900">{d.name}</h3>
              <p className="mt-1 flex-1 text-sm text-slate-500">{d.description}</p>
              <p className="mt-3 text-xs text-slate-500">HoD: <span className="font-medium text-slate-700">{d.hod?.name || 'Not assigned'}</span></p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                {[[GraduationCap, d.students, 'Students'], [Users, d.faculty, 'Faculty'], [BookOpen, d.courses, 'Courses']].map(([Icon, n, l]) => (
                  <div key={l}><Icon className="mx-auto h-4 w-4 text-slate-400" /><p className="mt-1 text-lg font-bold text-slate-900">{n}</p><p className="text-xs text-slate-500">{l}</p></div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? 'Edit department' : 'Add department'}
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
        {form && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input className="sm:col-span-2" label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <Textarea label="Description" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
            {form._id ? (
              <Select label="Head of department (HOD)" value={form.hod} onChange={(e) => setForm({ ...form, hod: e.target.value })} disabled={loadingCandidates}
                placeholder={loadingCandidates ? 'Loading faculty…' : 'None'}
                options={(candidates || []).filter((f) => !f.hodOf).map((f) => ({ value: f._id, label: `${f.name}${f.designation ? ` · ${f.designation}` : ''}${f.employeeId ? ` (${f.employeeId})` : ''}` }))}
                hint={loadingCandidates ? undefined : (candidates || []).length
                  ? `Only faculty of ${form.code} are listed. The HOD submits daily attendance for every semester of this department.`
                  : `No faculty have registered in ${form.code} yet. Ask them to register as Faculty with department ${form.code}.`} />
            ) : <p className="text-xs text-slate-500">After creating the department, edit it to choose an HOD from its faculty.</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
