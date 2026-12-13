import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Megaphone, Trash2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDateTime } from '../lib/format';
import { Card, Button, Input, Textarea, Select, Modal, PageHeader, PageLoader, ErrorBox, EmptyState, Badge, Avatar } from '../components/ui';

const tone = { urgent: 'red', important: 'amber', normal: 'gray' };

export default function Announcements() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const canPost = isAdmin || Boolean(user.hodOf);
  const { data, loading, error, reload } = useFetch('/announcements');
  const { data: depts } = useFetch(isAdmin ? '/departments' : null);
  const [form, setForm] = useState(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState('');

  const aiDraft = async () => {
    setBusy('ai');
    try {
      const { data: d } = await api.post('/ai/announcement', { points: notes, audience: form.audience });
      setForm((f) => ({ ...f, ...d }));
      toast.success('Draft ready. Review it before posting.');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const save = async () => {
    setBusy('save');
    try { await api.post('/announcements', form); toast.success('Announcement posted'); setForm(null); setNotes(''); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const remove = async (a) => {
    if (!window.confirm('Delete this announcement?')) return;
    try { await api.delete(`/announcements/${a._id}`); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title="Announcements" subtitle={user.hodOf ? `Campus notices, and notifications you send to ${user.hodOf.code}` : 'Campus notices and updates'}
        actions={canPost && <Button icon={Plus} onClick={() => setForm({ title: '', body: '', audience: user.hodOf ? 'student' : 'all', priority: 'normal', department: user.hodOf?._id || '' })}>{user.hodOf ? 'Notify students' : 'New announcement'}</Button>} />
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data.length ? <Card><EmptyState icon={Megaphone} title="No announcements yet" /></Card> : (
        <div className="space-y-4">
          {data.map((a) => (
            <Card key={a._id} className={`p-5 ${a.priority === 'urgent' ? 'border-l-4 border-l-rose-500' : a.priority === 'important' ? 'border-l-4 border-l-amber-400' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={a.author?.name} size="sm" />
                  <div><p className="text-sm font-medium text-slate-800">{a.author?.name}</p><p className="text-xs text-slate-500">{fmtDateTime(a.createdAt)}</p></div>
                </div>
                <div className="flex items-center gap-1.5">
                  {a.priority !== 'normal' && <Badge tone={tone[a.priority]}>{a.priority}</Badge>}
                  <Badge>{a.audience === 'all' ? 'everyone' : a.audience}</Badge>
                  {a.department && <Badge tone="brand">{a.department.code}</Badge>}
                  {(user.role === 'admin' || a.author?._id === user._id) && <Button size="sm" variant="ghost" icon={Trash2} aria-label="Delete" className="text-rose-600" onClick={() => remove(a)} />}
                </div>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-slate-900">{a.title}</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{a.body}</p>
            </Card>
          ))}
        </div>
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title="New announcement" wide
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={busy === 'save'} onClick={save} disabled={!form?.title || !form?.body}>Post</Button></>}>
        {form && (
          <div className="space-y-4">
            <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-violet-800"><Sparkles className="h-4 w-4" />Write with AI</p>
              <Textarea rows={3} placeholder="e.g. guest lecture on cloud computing, Friday 2pm, seminar hall, CSE 5th sem compulsory, bring ID" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="mt-2 flex justify-end"><Button size="sm" variant="ai" icon={Sparkles} loading={busy === 'ai'} disabled={!notes.trim()} onClick={aiDraft}>Generate draft</Button></div>
            </div>
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Textarea label="Message" rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Select label="Audience" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} options={[{ value: 'all', label: 'Everyone' }, { value: 'student', label: 'Students' }, { value: 'faculty', label: 'Faculty' }]} />
              <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={['normal', 'important', 'urgent'].map((p) => ({ value: p, label: p }))} />
              {isAdmin
                ? <Select label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="All departments" options={(depts || []).map((d) => ({ value: d._id, label: d.code }))} />
                : <Input label="Department" value={user.hodOf.code} disabled hint="HODs post to their own department" />}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
