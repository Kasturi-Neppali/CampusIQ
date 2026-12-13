import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Send } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import useFetch from '../lib/useFetch';
import { fmtDateTime } from '../lib/format';
import { Card, CardHeader, Button, Badge, PageLoader, ErrorBox, EmptyState } from '../components/ui';

export default function ExamResults() {
  const { id } = useParams();
  const { data: exam, loading, error, reload } = useFetch(`/exams/${id}`);
  const [roster, setRoster] = useState([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (exam) setRoster(exam.roster); }, [exam]);

  if (loading && !exam) return <PageLoader />;
  if (error) return <ErrorBox message={error} />;
  const update = (i, k, v) => setRoster((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const entered = roster.filter((r) => r.marks !== '');
  const avg = entered.length ? (entered.reduce((s, r) => s + Number(r.marks), 0) / entered.length).toFixed(1) : '—';

  const save = async (publish) => {
    setSaving(true);
    try {
      const { data } = await api.put(`/exams/${id}/results`, { results: roster.map((r) => ({ student: r.student._id, marks: r.marks, remarks: r.remarks })), publish });
      toast.success(publish ? 'Results published to students' : `Saved ${data.count} results`);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <Link to="/exams" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Exams</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Badge tone="brand">{exam.course.code}</Badge>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-500">{exam.course.title} · {fmtDateTime(exam.date)} · max {exam.maxMarks}</p>
          </div>
          <div className="text-right">
            <Badge tone={exam.resultsPublished ? 'green' : 'amber'}>{exam.resultsPublished ? 'published' : 'draft'}</Badge>
            <p className="mt-2 text-sm text-slate-500">Entered {entered.length}/{roster.length} · class average {avg}</p>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Marks entry" action={<div className="flex gap-2">
          <Button variant="secondary" icon={Save} loading={saving} onClick={() => save()}>Save draft</Button>
          {exam.resultsPublished
            ? <Button variant="secondary" loading={saving} onClick={() => save(false)}>Unpublish</Button>
            : <Button icon={Send} loading={saving} onClick={() => save(true)}>Publish</Button>}
        </div>} />
        {roster.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Roll no.</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Remarks</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((r, i) => (
                  <tr key={r.student._id}>
                    <td className="px-4 py-2">{r.student.rollNumber}</td>
                    <td className="px-4 py-2 font-medium">{r.student.name}</td>
                    <td className="px-4 py-2"><input type="number" min={0} max={exam.maxMarks} value={r.marks} onChange={(e) => update(i, 'marks', e.target.value)} aria-label={`Marks for ${r.student.name}`}
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 outline-none focus:border-brand-500" /></td>
                    <td className="px-4 py-2"><input value={r.remarks} onChange={(e) => update(i, 'remarks', e.target.value)} aria-label={`Remarks for ${r.student.name}`}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 outline-none focus:border-brand-500" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="No students enrolled" />}
      </Card>
    </div>
  );
}
