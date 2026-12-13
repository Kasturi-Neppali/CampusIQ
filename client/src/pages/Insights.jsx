import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Sparkles, ArrowLeft, ThumbsUp, AlertTriangle, Lightbulb, RefreshCw, Brain } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import { Card, CardHeader, Button, Badge, PageHeader, Spinner, Table, PercentBadge } from '../components/ui';

const riskTone = { low: 'green', medium: 'amber', high: 'red' };

export default function Insights() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try { const r = await api.get(`/ai/insights${id ? `/${id}` : ''}`); setData(r.data); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const Section = ({ icon: Icon, title, items, tone }) => (
    <Card>
      <CardHeader title={title} icon={Icon} />
      {items.length ? <ul className="space-y-2 p-5">{items.map((t, i) => <li key={i} className={`rounded-lg px-3 py-2 text-sm ${tone}`}>{t}</li>)}</ul>
        : <p className="p-5 text-sm text-slate-500">Nothing to flag.</p>}
    </Card>
  );

  return (
    <div className="space-y-6">
      {id && <Link to="/students" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Students</Link>}
      <PageHeader title={id ? `AI insights${data ? `: ${data.profile.student.name}` : ''}` : 'My AI insights'}
        subtitle="An AI analysis of attendance, exam results and assignment progress"
        actions={<Button variant="ai" icon={data ? RefreshCw : Sparkles} loading={busy} onClick={run}>{data ? 'Regenerate' : 'Analyse performance'}</Button>} />

      {!data && !busy && (
        <Card className="p-10 text-center">
          <div className="mx-auto w-fit rounded-2xl bg-gradient-to-br from-violet-500 to-brand-600 p-3"><Brain className="h-8 w-8 text-white" /></div>
          <p className="mt-4 text-lg font-semibold text-slate-800">Get a personalised performance review</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">The AI reviews attendance, published results and assignment status, flags risks early and suggests specific next steps.</p>
        </Card>
      )}
      {busy && !data && <Card className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500"><Spinner />Analysing academic records…</Card>}

      {data && (
        <>
          <Card className="p-6">
            <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-violet-600" /><p className="font-semibold text-slate-900">Summary</p>
              <Badge tone={riskTone[data.riskLevel]} className="ml-auto">{data.riskLevel} risk</Badge></div>
            <p className="mt-3 leading-relaxed text-slate-700">{data.summary}</p>
          </Card>
          <div className="grid gap-6 lg:grid-cols-3">
            <Section icon={ThumbsUp} title="Strengths" items={data.strengths} tone="bg-emerald-50 text-emerald-900" />
            <Section icon={AlertTriangle} title="Concerns" items={data.concerns} tone="bg-amber-50 text-amber-900" />
            <Section icon={Lightbulb} title="Recommendations" items={data.recommendations} tone="bg-brand-50 text-brand-900" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><CardHeader title="Attendance data used" />
              <Table rowKey={(r) => r.month} rows={data.profile.attendance.byMonth} empty="No attendance recorded" columns={[
                { key: 'label', label: 'Month' }, { key: 'a', label: 'Days attended', render: (r) => `${r.attended}/${r.total}` },
                { key: 'p', label: '%', render: (r) => <PercentBadge value={r.percentage} /> }]} /></Card>
            <Card><CardHeader title="Results data used" />
              <Table rowKey={(r) => r.examId} rows={data.profile.results} empty="No published results" columns={[
                { key: 'course', label: 'Course' }, { key: 'title', label: 'Exam' },
                { key: 'm', label: 'Marks', render: (r) => `${r.marks}/${r.maxMarks}` },
                { key: 'p', label: 'Score', render: (r) => <PercentBadge value={r.percentage} threshold={40} /> }]} /></Card>
          </div>
          <p className="text-xs text-slate-500">AI-generated analysis. It supports, but does not replace, guidance from faculty advisors.</p>
        </>
      )}
    </div>
  );
}
