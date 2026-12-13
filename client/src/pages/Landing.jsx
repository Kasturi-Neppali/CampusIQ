import { Link } from 'react-router-dom';
import {
  Sparkles, CalendarCheck, FileText, ClipboardList, Megaphone, Brain, ShieldCheck, ArrowRight, BarChart3,
  GraduationCap, Presentation, Check, UserPlus, LayoutDashboard, Wand2, BookOpen, TrendingUp, Clock,
} from 'lucide-react';
import { Logo } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  { icon: Sparkles, title: 'AI Campus Assistant', text: 'Ask about deadlines, exams, attendance or any concept. Answers use your live campus data.', tone: 'from-violet-500 to-purple-600' },
  { icon: Brain, title: 'Performance Insights', text: 'AI spots at-risk students early and gives each learner specific next steps.', tone: 'from-brand-500 to-indigo-600' },
  { icon: Wand2, title: 'AI Question Generator', text: 'Create MCQs and descriptive questions tagged by Bloom\'s level in seconds.', tone: 'from-fuchsia-500 to-pink-600' },
  { icon: CalendarCheck, title: 'Smart Attendance', text: 'One-tap roll call, course reports and automatic 75% shortage alerts.', tone: 'from-emerald-500 to-teal-600' },
  { icon: FileText, title: 'Assignments & AI Feedback', text: 'Online submissions with AI-drafted feedback that faculty review before grading.', tone: 'from-amber-400 to-orange-500' },
  { icon: Megaphone, title: 'Targeted Announcements', text: 'Notices by role and department, drafted with AI from a few bullet points.', tone: 'from-sky-500 to-blue-600' },
  { icon: BarChart3, title: 'Role-based Dashboards', text: 'Admin, faculty and student dashboards with the numbers each one needs.', tone: 'from-rose-500 to-red-600' },
  { icon: ShieldCheck, title: 'Secure by Design', text: 'JWT sessions, role-based access, hashed passwords and rate limiting.', tone: 'from-slate-600 to-slate-800' },
];

const ROLES = [
  { icon: ShieldCheck, role: 'Administrators', points: ['Manage students, faculty & departments', 'Campus-wide attendance analytics', 'Courses, exams & announcements'] },
  { icon: Presentation, role: 'Faculty', points: ['Roll call in seconds', 'Grade with AI-drafted feedback', 'Generate question papers with AI'] },
  { icon: GraduationCap, role: 'Students', points: ['Attendance & result tracking', 'Submit assignments online', 'Personal AI tutor & study planner'] },
];

const STEPS = [
  { icon: UserPlus, title: 'Create your account', text: 'Register as a student, faculty member or administrator.' },
  { icon: LayoutDashboard, title: 'Open your dashboard', text: 'See courses, deadlines, attendance and results for your role.' },
  { icon: Sparkles, title: 'Work smarter with AI', text: 'Ask questions, get insights and automate routine work.' },
];

function ProductPreview() {
  const bars = [82, 91, 68, 88, 76];
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-r from-brand-500/30 via-violet-500/30 to-fuchsia-500/30 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <span className="h-3 w-3 rounded-full bg-rose-400/80" /><span className="h-3 w-3 rounded-full bg-amber-400/80" /><span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-3 rounded-md bg-white/5 px-3 py-1 text-xs text-slate-400">smartcampus.ai/dashboard</span>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          {[[BookOpen, 'Enrolled courses', '4'], [CalendarCheck, 'Attendance', '84.3%'], [Clock, 'Pending work', '2']].map(([Icon, l, v]) => (
            <div key={l} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between"><p className="text-xs text-slate-400">{l}</p><Icon className="h-4 w-4 text-brand-300" /></div>
              <p className="mt-2 text-2xl font-bold text-white">{v}</p>
            </div>
          ))}
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 sm:col-span-2">
            <p className="text-xs text-slate-400">Attendance by course</p>
            <div className="mt-4 flex h-28 items-end gap-3">
              {bars.map((h, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <div className="w-full max-w-12 rounded-t-md bg-[#257de0]" style={{ height: `${h}%`, opacity: h < 75 ? 0.45 : 1 }} />
                  <span className="text-[10px] text-slate-500">CS50{i + 1}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-violet-400/20 bg-gradient-to-br from-violet-500/15 to-brand-500/10 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-200"><Sparkles className="h-3.5 w-3.5" /> AI insight</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">Strong in DBMS (88%). Focus on <b className="text-white">CS503</b>: attendance is below 75%.</p>
            <p className="mt-3 flex items-center gap-1 text-xs text-emerald-300"><TrendingUp className="h-3.5 w-3.5" /> Low risk</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const cta = user ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden bg-slate-950 pb-24">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
        <div className="absolute left-1/2 top-0 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-brand-600/25 blur-3xl" />

        <header className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Logo light />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#roles" className="hover:text-white">For everyone</a>
            <a href="#how" className="hover:text-white">How it works</a>
          </nav>
          {user ? (
            <Link to="/dashboard" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-brand-50">Open dashboard</Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10">Sign in</Link>
              <Link to="/register" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg hover:bg-brand-50">Register</Link>
            </div>
          )}
        </header>

        <div className="animate-rise relative mx-auto max-w-4xl px-6 pt-16 text-center sm:pt-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-brand-200 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> Campus management with Generative AI built in
          </span>
          <h1 className="mt-7 text-5xl font-extrabold tracking-tight text-white sm:text-7xl">
            Smart Learning.<br />
            <span className="bg-gradient-to-r from-brand-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">Smarter Campus.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
            SmartCampus AI brings administrators, faculty and students onto one intelligent platform for academics,
            attendance, assignments, examinations and communication.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link to={cta} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-violet-600 px-6 py-3.5 font-semibold text-white shadow-xl shadow-brand-600/30 transition hover:brightness-110">
              {user ? 'Go to dashboard' : 'Get started free'} <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#features" className="rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 font-semibold text-white backdrop-blur transition hover:bg-white/10">Explore features</a>
          </div>
        </div>
        <div className="relative px-6"><ProductPreview /></div>
      </section>

      <section id="features" className="relative py-24">
        <div className="bg-grid-light absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="relative mx-auto max-w-7xl px-6">
          <p className="text-center text-sm font-semibold uppercase tracking-widest text-brand-600">Features</p>
          <h2 className="mt-3 text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Everything your campus runs on</h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-slate-600">Not just records: an intelligent platform that helps people act on them.</p>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text, tone }) => (
              <div key={title} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/5">
                <div className={`inline-flex rounded-xl bg-gradient-to-br p-2.5 text-white shadow-lg ${tone}`}><Icon className="h-5 w-5" /></div>
                <h3 className="mt-5 font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="roles" className="bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-center text-sm font-semibold uppercase tracking-widest text-brand-600">Built for everyone</p>
          <h2 className="mt-3 text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">One platform, three tailored experiences</h2>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {ROLES.map(({ icon: Icon, role, points }) => (
              <div key={role} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100"><Icon className="h-6 w-6" /></div>
                <h3 className="mt-5 text-xl font-semibold text-slate-900">{role}</h3>
                <ul className="mt-5 space-y-3">
                  {points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm text-slate-600">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"><Check className="h-3 w-3" /></span>{p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="py-24">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-center text-sm font-semibold uppercase tracking-widest text-brand-600">How it works</p>
          <h2 className="mt-3 text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Up and running in minutes</h2>
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="relative text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-xl shadow-brand-500/25"><Icon className="h-6 w-6" /></div>
                <p className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-400">Step {i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-slate-950 px-8 py-14 text-center shadow-2xl">
          <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-brand-600/40 blur-3xl" />
          <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-violet-600/40 blur-3xl" />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready for a smarter campus?</h2>
            <p className="mx-auto mt-4 max-w-lg text-slate-400">Create your account and see your dashboard in under a minute.</p>
            <Link to={cta} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-slate-900 shadow-xl transition hover:bg-brand-50">
              {user ? 'Go to dashboard' : 'Create your account'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <Logo />
          <p className="text-sm text-slate-500">© {new Date().getFullYear()} SmartCampus AI · Smart Learning. Smarter Campus. Powered by AI.</p>
        </div>
      </footer>
    </div>
  );
}
