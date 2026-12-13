import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Sparkles, Send, Square, Trash2, MessageSquare, ListChecks, CalendarRange, Eye, EyeOff, Copy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg, streamChat } from '../lib/api';
import useFetch from '../lib/useFetch';
import { Card, CardHeader, Button, Input, Select, Textarea, PageHeader, Badge, Spinner } from '../components/ui';
import Markdown from '../components/Markdown';

const SUGGESTIONS = {
  student: ['What deadlines do I have this week?', 'Which courses is my attendance low in?', 'Explain gradient descent with a simple example', 'How should I prepare for my upcoming exams?'],
  faculty: ['Draft a rubric for a REST API project', 'Suggest an engaging activity to teach normalisation', 'Summarise my upcoming exams', 'Write 3 viva questions on decision trees'],
  admin: ['Summarise the current state of the campus', 'Draft a policy note on the 75% attendance rule', 'Plan a timeline for end-term exam preparation', 'Ideas to improve student engagement'],
};

function Chat() {
  const { user } = useAuth();
  const key = `smartcampus_chat_${user._id}`;
  const [messages, setMessages] = useState(() => JSON.parse(sessionStorage.getItem(key) || '[]'));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const abortRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => { sessionStorage.setItem(key, JSON.stringify(messages)); endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, key]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    const history = [...messages, { role: 'user', content }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setBusy(true);
    abortRef.current = new AbortController();
    try {
      await streamChat(history, {
        signal: abortRef.current.signal,
        onText: (t) => setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: m.at(-1).content + t }]),
      });
    } catch (e) {
      if (e.name !== 'AbortError') {
        toast.error(e.message);
        setMessages((m) => (m.at(-1).content ? m : m.slice(0, -2)));
        setInput(content);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex h-[calc(100vh-15rem)] min-h-[480px] flex-col">
      <CardHeader title="Campus Assistant" subtitle="Knows your courses, deadlines, exams and announcements" icon={MessageSquare}
        action={messages.length > 0 && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setMessages([])}>Clear</Button>} />
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {!messages.length && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="rounded-2xl bg-gradient-to-br from-violet-500 to-brand-600 p-3"><Sparkles className="h-7 w-7 text-white" /></div>
            <p className="mt-4 text-lg font-semibold text-slate-800">How can I help, {user.name.replace(/^(Dr\.|Prof\.)\s*/, '').split(' ')[0]}?</p>
            <div className="mt-6 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
              {SUGGESTIONS[user.role].map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-xl border border-slate-200 px-4 py-3 text-left text-sm text-slate-700 transition hover:border-brand-300 hover:bg-brand-50">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.role === 'user' ? 'bg-brand-600 text-white' : 'border border-slate-200 bg-slate-50'}`}>
              {m.role === 'user' ? <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                : m.content ? <Markdown>{m.content}</Markdown> : <span className="flex items-center gap-2 text-sm text-slate-500"><Spinner className="h-4 w-4" />Thinking…</span>}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-slate-100 p-4">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder="Ask anything about your campus life or coursework…"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          className="max-h-40 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        {busy ? <Button type="button" variant="secondary" icon={Square} onClick={() => abortRef.current?.abort()}>Stop</Button>
          : <Button type="submit" variant="ai" icon={Send} disabled={!input.trim()}>Send</Button>}
      </form>
    </Card>
  );
}

function QuizGenerator() {
  const { data: courses } = useFetch('/courses');
  const [form, setForm] = useState({ topic: '', count: 5, difficulty: 'medium', courseId: '', types: ['mcq'] });
  const [quiz, setQuiz] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showAns, setShowAns] = useState(false);
  const toggleType = (t) => setForm((f) => ({ ...f, types: f.types.includes(t) ? f.types.filter((x) => x !== t) : [...f.types, t] }));

  const generate = async () => {
    setBusy(true);
    try { const { data } = await api.post('/ai/quiz', form); setQuiz(data); setShowAns(false); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const copy = () => {
    const text = quiz.questions.map((q, i) => `${i + 1}. ${q.question} [${q.marks}]${q.options.length ? `\n${q.options.map((o, j) => `   ${'ABCD'[j]}) ${o}`).join('\n')}` : ''}\n   Answer: ${q.answer}`).join('\n\n');
    navigator.clipboard.writeText(`${quiz.title}\n\n${text}`);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit p-5">
        <div className="space-y-4">
          <Input label="Topic" placeholder="e.g. Normalisation up to BCNF" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          <Select label="Course (optional)" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} placeholder="None" options={(courses || []).map((c) => ({ value: c._id, label: `${c.code} – ${c.title}` }))} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Questions" type="number" min={1} max={20} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
            <Select label="Difficulty" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} options={['easy', 'medium', 'hard'].map((d) => ({ value: d, label: d }))} />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">Question types</p>
            <div className="flex gap-2">{[['mcq', 'MCQ'], ['short', 'Short'], ['long', 'Long']].map(([t, l]) => (
              <button key={t} type="button" onClick={() => toggleType(t)} className={`rounded-full border px-3 py-1 text-sm ${form.types.includes(t) ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-600'}`}>{l}</button>
            ))}</div>
          </div>
          <Button variant="ai" icon={Sparkles} className="w-full" loading={busy} disabled={!form.topic.trim() || !form.types.length} onClick={generate}>Generate questions</Button>
        </div>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader title={quiz?.title || 'Generated questions'} icon={ListChecks} action={quiz && <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={showAns ? EyeOff : Eye} onClick={() => setShowAns(!showAns)}>{showAns ? 'Hide' : 'Show'} answers</Button>
          <Button size="sm" variant="secondary" icon={Copy} onClick={copy}>Copy</Button></div>} />
        {busy ? <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500"><Spinner />Writing questions…</div>
          : !quiz ? <p className="p-10 text-center text-sm text-slate-500">Pick a topic and generate a question set. Questions are tagged by Bloom's taxonomy level.</p> : (
            <ol className="divide-y divide-slate-100">
              {quiz.questions.map((q, i) => (
                <li key={i} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-slate-800">{i + 1}. {q.question}</p>
                    <div className="flex shrink-0 gap-1"><Badge tone="violet">{q.bloomLevel}</Badge><Badge>{q.marks}m</Badge></div>
                  </div>
                  {q.options.length > 0 && <ul className="mt-2 grid gap-1 sm:grid-cols-2">{q.options.map((o, j) => (
                    <li key={j} className={`rounded-lg px-3 py-1.5 text-sm ${showAns && o === q.answer ? 'bg-emerald-50 font-medium text-emerald-800' : 'bg-slate-50 text-slate-700'}`}>{'ABCD'[j]}) {o}</li>
                  ))}</ul>}
                  {showAns && <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-sm text-slate-700">
                    {!q.options.length && <p><b>Answer:</b> {q.answer}</p>}<p className="mt-1 text-slate-600"><b>Why:</b> {q.explanation}</p></div>}
                </li>
              ))}
            </ol>
          )}
      </Card>
    </div>
  );
}

function StudyPlan() {
  const [form, setForm] = useState({ goal: '', hoursPerDay: 3, days: 7 });
  const [plan, setPlan] = useState('');
  const [busy, setBusy] = useState(false);
  const generate = async () => {
    setBusy(true);
    try { const { data } = await api.post('/ai/study-plan', form); setPlan(data.plan); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit p-5">
        <div className="space-y-4">
          <Textarea label="Your goal (optional)" rows={3} placeholder="e.g. score 80%+ in the ML end-term, catch up on DBMS" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Days" type="number" min={1} max={30} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} />
            <Input label="Hours / day" type="number" min={1} max={12} value={form.hoursPerDay} onChange={(e) => setForm({ ...form, hoursPerDay: e.target.value })} />
          </div>
          <Button variant="ai" icon={Sparkles} className="w-full" loading={busy} onClick={generate}>Create my study plan</Button>
          <p className="text-xs text-slate-500">Uses your upcoming exams, pending assignments, scores and attendance.</p>
        </div>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader title="Your study plan" icon={CalendarRange} />
        <div className="p-5">{busy ? <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500"><Spinner />Planning your schedule…</div>
          : plan ? <Markdown>{plan}</Markdown> : <p className="py-10 text-center text-sm text-slate-500">Your personalised plan will appear here.</p>}</div>
      </Card>
    </div>
  );
}

export default function AIAssistant() {
  const { user } = useAuth();
  const tabs = [['chat', 'Assistant', MessageSquare], ...(user.role === 'student' ? [['plan', 'Study planner', CalendarRange]] : [['quiz', 'Question generator', ListChecks]])];
  const [tab, setTab] = useState('chat');
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2">AI Assistant <Badge tone="violet">Generative AI</Badge></span>}
        subtitle="AI answers can contain mistakes. Check important details against official records." />
      <div className="mb-4 flex gap-2">
        {tabs.map(([k, l, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60'}`}>
            <Icon className="h-4 w-4" />{l}
          </button>
        ))}
      </div>
      {tab === 'chat' ? <Chat /> : tab === 'quiz' ? <QuizGenerator /> : <StudyPlan />}
    </>
  );
}
