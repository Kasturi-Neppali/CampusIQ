import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, Pencil, Trash2, Brain } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { Card, Button, Input, Select, Modal, Table, Badge, Avatar, PageHeader, PageLoader, ErrorBox } from '../components/ui';

const blank = (role) => ({ role, name: '', email: '', password: '', phone: '', department: '', semester: '', section: '', rollNumber: '', employeeId: '', designation: '', isActive: true });

export default function People({ role }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [sem, setSem] = useState('');
  const query = useMemo(() => {
    const p = new URLSearchParams({ role });
    if (dept) p.set('department', dept);
    if (sem && role === 'student') p.set('semester', sem);
    return `/users?${p}`;
  }, [role, dept, sem]);
  const { data, loading, error, reload } = useFetch(query);
  const { data: depts } = useFetch(isAdmin ? '/departments' : null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const rows = (data || []).filter((u) => !q || [u.name, u.email, u.rollNumber, u.employeeId].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  const deptOptions = (depts || []).map((d) => ({ value: d._id, label: `${d.code} – ${d.name}` }));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form, department: form.department || undefined, semester: form.semester ? Number(form.semester) : undefined };
      if (form._id) await api.put(`/users/${form._id}`, body);
      else await api.post('/users', body);
      toast.success(form._id ? 'Saved' : `${role === 'student' ? 'Student' : 'Faculty member'} added`);
      setForm(null);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.name}? This cannot be undone.`)) return;
    try { await api.delete(`/users/${u._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  const columns = [
    { key: 'name', label: 'Name', render: (u) => (
      <div className="flex items-center gap-3"><Avatar name={u.name} color={u.avatarColor} size="sm" />
        <div><p className="font-medium text-slate-800">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div></div>) },
    role === 'student'
      ? { key: 'rollNumber', label: 'Roll no.' }
      : { key: 'designation', label: 'Designation', render: (u) => <span>{u.designation || '—'}<span className="block text-xs text-slate-500">{u.employeeId}</span></span> },
    { key: 'department', label: 'Dept', render: (u) => u.department?.code || '—' },
    ...(role === 'student' ? [{ key: 'semester', label: 'Sem / Sec', render: (u) => `${u.semester || '—'} / ${u.section || '—'}` }] : []),
    { key: 'isActive', label: 'Status', render: (u) => <Badge tone={u.isActive ? 'green' : 'gray'}>{u.isActive ? 'active' : 'inactive'}</Badge> },
    { key: 'actions', label: '', className: 'text-right', render: (u) => (
      <div className="flex justify-end gap-1">
        {role === 'student' && <Button size="sm" variant="ghost" icon={Brain} onClick={() => navigate(`/students/${u._id}/insights`)} title="AI insights">Insights</Button>}
        {isAdmin && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ ...blank(role), ...u, department: u.department?._id || '', password: '' })} aria-label="Edit" />}
        {isAdmin && <Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600" onClick={() => remove(u)} aria-label="Delete" />}
      </div>) },
  ];

  return (
    <>
      <PageHeader title={role === 'student' ? 'Students' : 'Faculty'} subtitle={`${rows.length} ${role === 'student' ? 'students' : 'faculty members'}`}
        actions={isAdmin && <Button icon={Plus} onClick={() => setForm(blank(role))}>Add {role === 'student' ? 'student' : 'faculty'}</Button>} />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or ID"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm shadow-xs outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
          </div>
          {isAdmin && <Select className="sm:w-56" value={dept} onChange={(e) => setDept(e.target.value)} options={deptOptions} placeholder="All departments" />}
          {role === 'student' && <Select className="sm:w-40" value={sem} onChange={(e) => setSem(e.target.value)} placeholder="All semesters"
            options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: s, label: `Semester ${s}` }))} />}
        </div>
        {loading && !data ? <PageLoader /> : error ? <div className="p-4"><ErrorBox message={error} onRetry={reload} /></div> : <Table columns={columns} rows={rows} />}
      </Card>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? `Edit ${form.name}` : `Add ${role}`}
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={form.name} onChange={set('name')} required />
            <Input label="Email" type="email" value={form.email} onChange={set('email')} required />
            <Input label={form._id ? 'New password' : 'Password'} type="password" value={form.password} onChange={set('password')} hint={form._id ? 'Leave blank to keep current' : 'Defaults to campus123'} />
            <Input label="Phone" value={form.phone || ''} onChange={set('phone')} />
            <Select label="Department" value={form.department} onChange={set('department')} options={deptOptions} placeholder="Select department" />
            {role === 'student' ? (
              <>
                <Input label="Roll number" value={form.rollNumber || ''} onChange={set('rollNumber')} />
                <Select label="Semester" value={form.semester || ''} onChange={set('semester')} placeholder="Select" options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: s, label: `Semester ${s}` }))} />
                <Input label="Section" value={form.section || ''} onChange={set('section')} />
              </>
            ) : (
              <>
                <Input label="Employee ID" value={form.employeeId || ''} onChange={set('employeeId')} />
                <Input label="Designation" value={form.designation || ''} onChange={set('designation')} />
              </>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
              <input type="checkbox" checked={form.isActive} onChange={set('isActive')} className="h-4 w-4 rounded accent-brand-600" /> Account active
            </label>
            {!form._id && role === 'student' && <p className="text-xs text-slate-500 sm:col-span-2">The student is enrolled automatically in their department's courses for the chosen semester.</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
