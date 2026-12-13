import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Send, Sparkles, Trash2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDateTime, relDays } from '../lib/format';
import { Card, CardHeader, Button, Textarea, Input, Modal, Badge, PageLoader, ErrorBox, EmptyState } from '../components/ui';

function GradeModal({ sub, assignment, onClose, onSaved }) {
  const [marks, setMarks] = useState(sub.marks ?? '');
  const [feedback, setFeedback] = useState(sub.feedback || '');
  const [ai, setAi] = useState(null);
  const [busy, setBusy] = useState('');

  const draft = async () => {
    setBusy('ai');
    try {
      const { data } = await api.post(`/ai/feedback/${sub._id}`);
      setAi(data);
      setFeedback(data.feedback);
      if (marks === '') setMarks(data.suggestedMarks);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const save = async () => {
    setBusy('save');
    try {
      await api.put(`/assignments/submissions/${sub._id}/grade`, { marks: Number(marks), feedback });
      toast.success('Graded'); onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };

  return (
    <Modal open onClose={onClose} wide title={`Grade: ${sub.student.name}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy === 'save'} onClick={save} icon={CheckCircle2}>Save grade</Button></>}>
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">{sub.content}</div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">Submitted {fmtDateTime(sub.submittedAt)}</p>
          <Button variant="ai" size="sm" icon={Sparkles} loading={busy === 'ai'} onClick={draft}>Draft feedback with AI</Button>
        </div>
        {ai && <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900"><b>AI suggests {ai.suggestedMarks}/{assignment.maxMarks}.</b> {ai.justification} <span className="block mt-1 text-xs text-violet-700">Review and edit before saving. You decide the final grade.</span></div>}
        <Input label={`Marks (out of ${assignment.maxMarks})`} type="number" min={0} max={assignment.maxMarks} value={marks} onChange={(e) => setMarks(e.target.value)} />
        <Textarea label="Feedback to student" rows={7} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      </div>
    </Modal>
  );
}

export default function AssignmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const staff = user.role !== 'student';
  const { data: a, loading, error, reload } = useFetch(`/assignments/${id}`);
  const [content, setContent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [grading, setGrading] = useState(null);

  if (loading && !a) return <PageLoader />;
  if (error) return <ErrorBox message={error} />;
  const sub = a.submission;
  const text = content ?? sub?.content ?? '';

  const submit = async () => {
    setSaving(true);
    try { await api.post(`/assignments/${id}/submit`, { content: text }); toast.success('Submitted!'); setContent(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  const remove = async () => {
    if (!window.confirm('Delete this assignment and all its submissions?')) return;
    try { await api.delete(`/assignments/${id}`); toast.success('Deleted'); navigate('/assignments'); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <Link to="/assignments" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Assignments</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex gap-2"><Badge tone="brand">{a.course.code}</Badge><Badge>{a.maxMarks} marks</Badge></div>
            <h1 className="mt-3 text-2xl font-bold text-slate-900">{a.title}</h1>
            <p className="mt-1 text-sm text-slate-500">Due {fmtDateTime(a.dueDate)} ({relDays(a.dueDate)})</p>
          </div>
          {staff && <Button variant="secondary" icon={Trash2} className="text-rose-600" onClick={remove}>Delete</Button>}
        </div>
        <p className="mt-4 whitespace-pre-wrap text-slate-700">{a.description}</p>
      </Card>

      {staff ? (
        <Card>
          <CardHeader title={`Submissions (${a.submissions.length})`} />
          {a.submissions.length ? (
            <ul className="divide-y divide-slate-100">
              {a.submissions.map((s) => (
                <li key={s._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{s.student.name} <span className="text-xs font-normal text-slate-500">{s.student.rollNumber}</span></p>
                    <p className="truncate text-xs text-slate-500">{s.content}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {s.status === 'graded' ? <Badge tone="green">{s.marks}/{a.maxMarks}</Badge> : <Badge tone="amber">to grade</Badge>}
                    <Button size="sm" variant="secondary" onClick={() => setGrading(s)}>{s.status === 'graded' ? 'Edit' : 'Grade'}</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No submissions yet" />}
        </Card>
      ) : (
        <Card>
          <CardHeader title="Your submission" action={sub && <Badge tone={sub.status === 'graded' ? 'green' : 'blue'}>{sub.status}</Badge>} />
          <div className="space-y-4 p-5">
            {sub?.status === 'graded' ? (
              <>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="text-sm text-emerald-800">Marks</p><p className="text-3xl font-bold text-emerald-900">{sub.marks}<span className="text-lg text-emerald-700">/{a.maxMarks}</span></p></div>
                {sub.feedback && <div><p className="mb-1 text-sm font-semibold text-slate-700">Feedback</p><p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{sub.feedback}</p></div>}
                <div><p className="mb-1 text-sm font-semibold text-slate-700">Your answer</p><p className="whitespace-pre-wrap text-sm text-slate-600">{sub.content}</p></div>
              </>
            ) : (
              <>
                <Textarea rows={10} placeholder="Write your answer or paste a link to your work (e.g. GitHub repository, Google Drive)." value={text} onChange={(e) => setContent(e.target.value)} />
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">{sub ? `Last submitted ${fmtDateTime(sub.submittedAt)}. You can resubmit until it is graded.` : 'Not submitted yet.'}</p>
                  <Button icon={Send} loading={saving} onClick={submit} disabled={!text.trim()}>{sub ? 'Resubmit' : 'Submit'}</Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
      {grading && <GradeModal sub={grading} assignment={a} onClose={() => setGrading(null)} onSaved={() => { setGrading(null); reload(); }} />}
    </div>
  );
}
