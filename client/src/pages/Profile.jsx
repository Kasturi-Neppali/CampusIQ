import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import { Card, CardHeader, Button, Input, Avatar, Badge, PageHeader } from '../components/ui';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', avatarColor: user.avatarColor });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');

  const save = async () => {
    setBusy('p');
    try { const { data } = await api.patch('/auth/me', form); setUser(data); toast.success('Profile updated'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const changePw = async () => {
    if (pw.newPassword !== pw.confirm) return toast.error('Passwords do not match');
    setBusy('pw');
    try { await api.post('/auth/change-password', pw); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '', confirm: '' }); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };

  const facts = [
    ['Email', user.email], ['Role', user.role], ['Department', user.department?.name],
    ...(user.role === 'student' ? [['Roll number', user.rollNumber], ['Semester', user.semester], ['Section', user.section]] : []),
    ...(user.role === 'faculty' ? [['Employee ID', user.employeeId], ['Designation', user.designation]] : []),
  ].filter(([, v]) => v);

  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 text-center">
          <div className="flex justify-center"><Avatar name={form.name} color={form.avatarColor} size="lg" /></div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{user.name}</p>
          <Badge tone="brand" className="mt-1">{user.role}</Badge>
          <dl className="mt-6 space-y-2 text-left text-sm">
            {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt className="text-slate-500">{k}</dt><dd className="truncate font-medium capitalize text-slate-800">{v}</dd></div>)}
          </dl>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Personal details" />
            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-slate-700">Avatar colour</p>
                <div className="flex gap-2">{COLORS.map((c) => (
                  <button key={c} onClick={() => setForm({ ...form, avatarColor: c })} aria-label={`Colour ${c}`}
                    className={`h-8 w-8 rounded-full ring-offset-2 ${form.avatarColor === c ? 'ring-2 ring-slate-800' : ''}`} style={{ background: c }} />
                ))}</div>
              </div>
              <div className="flex justify-end"><Button icon={Save} loading={busy === 'p'} onClick={save}>Save changes</Button></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Change password" icon={KeyRound} />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <Input label="Current" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
              <Input label="New" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
              <Input label="Confirm new" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
              <div className="flex justify-end sm:col-span-3"><Button loading={busy === 'pw'} onClick={changePw} disabled={!pw.newPassword}>Update password</Button></div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
