import { Link } from 'react-router-dom';
import { Sparkles, CalendarCheck, Brain, ShieldCheck } from 'lucide-react';
import { Logo } from './Layout';

const POINTS = [
  { icon: Sparkles, title: 'AI campus assistant', text: 'Answers grounded in your own timetable, deadlines and records.' },
  { icon: Brain, title: 'Early-warning insights', text: 'Spot attendance shortages and falling scores before they become problems.' },
  { icon: CalendarCheck, title: 'Everything in one place', text: 'Attendance, assignments, exams and notices for every role.' },
];

/** Two-column layout shared by the sign-in and registration pages. */
export default function AuthShell({ children, wide }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_75%)]" />
        <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-[30rem] w-[30rem] rounded-full bg-violet-600/30 blur-3xl" />

        <Link to="/" className="relative w-fit"><Logo light /></Link>

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> Generative AI for education
          </span>
          <h2 className="mt-5 text-4xl font-bold leading-[1.15] tracking-tight text-white xl:text-5xl">
            Smart Learning.<br />
            <span className="bg-gradient-to-r from-brand-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">Smarter Campus.</span>
          </h2>
          <ul className="mt-10 space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15"><Icon className="h-5 w-5 text-brand-200" /></div>
                <div><p className="font-semibold text-white">{title}</p><p className="mt-0.5 text-sm leading-relaxed text-slate-400">{text}</p></div>
              </li>
            ))}
          </ul>

        </div>

        <p className="relative flex items-center gap-2 text-sm text-slate-500"><ShieldCheck className="h-4 w-4" /> Secure sign-in · role-based access · encrypted passwords</p>
      </aside>

      <main className="relative flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="bg-grid-light absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)] lg:hidden" />
        <div className={`animate-rise relative w-full ${wide ? 'max-w-lg' : 'max-w-md'}`}>
          <div className="mb-10 lg:hidden"><Link to="/"><Logo /></Link></div>
          {children}
        </div>
      </main>
    </div>
  );
}
