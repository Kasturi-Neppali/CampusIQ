import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, GraduationCap, Building2, BookOpen, CalendarCheck, FileText, ClipboardList,
  Megaphone, Sparkles, LogOut, Menu, X, Brain, Bell, Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';

const SECTIONS = [
  { title: 'Overview', items: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'faculty', 'student'] },
  ] },
  { title: 'Management', items: [
    { to: '/students', label: 'Students', icon: GraduationCap, roles: ['admin', 'faculty'] },
    { to: '/faculty', label: 'Faculty', icon: Users, roles: ['admin'] },
    { to: '/departments', label: 'Departments', icon: Building2, roles: ['admin'] },
  ] },
  { title: 'Academics', items: [
    { to: '/courses', label: 'Courses', icon: BookOpen, roles: ['admin', 'faculty', 'student'] },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck, roles: ['admin', 'faculty', 'student'] },
    { to: '/assignments', label: 'Assignments', icon: FileText, roles: ['admin', 'faculty', 'student'] },
    { to: '/exams', label: 'Exams & Results', icon: ClipboardList, roles: ['admin', 'faculty', 'student'] },
    { to: '/announcements', label: 'Announcements', icon: Megaphone, roles: ['admin', 'faculty', 'student'] },
  ] },
  { title: 'AI Studio', items: [
    { to: '/ai', label: 'AI Assistant', icon: Sparkles, roles: ['admin', 'faculty', 'student'], ai: true },
    { to: '/insights', label: 'My AI Insights', icon: Brain, roles: ['student'], ai: true },
  ] },
];

export function Logo({ light }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-indigo-500 to-violet-600 shadow-lg shadow-brand-600/30 ring-1 ring-white/20">
        <GraduationCap className="h-5 w-5 text-white" />
        <Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 text-amber-300 drop-shadow" />
      </div>
      <div className="leading-tight">
        <p className={`text-[15px] font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
          SmartCampus <span className={light ? 'text-brand-300' : 'bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-transparent'}>AI</span>
        </p>
        <p className={`text-[10px] font-medium ${light ? 'text-slate-400' : 'text-slate-500'}`}>Smarter Campus. Powered by AI.</p>
      </div>
    </div>
  );
}

const roleTone = { admin: 'bg-rose-500/15 text-rose-300 ring-rose-400/30', faculty: 'bg-sky-500/15 text-sky-300 ring-sky-400/30', student: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30' };

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => i.roles.includes(user.role) && !(i.hodOnly && user.role === 'faculty' && !user.hodOf)) })).filter((s) => s.items.length);
  const current = SECTIONS.flatMap((s) => s.items).find((i) => pathname.startsWith(i.to));
  const signOut = () => { logout(); navigate('/login'); };

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-slate-950">
      <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-brand-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="relative px-5 pb-4 pt-6"><Link to="/dashboard"><Logo light /></Link></div>

      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{section.title}</p>
            <div className="space-y-0.5">
              {section.items.map(({ to, label, icon: Icon, ai }) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive
                    ? 'bg-gradient-to-r from-brand-600/90 to-violet-600/70 text-white shadow-lg shadow-brand-900/40'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-white' : ai ? 'text-violet-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                      {label}
                      {ai && !isActive && <span className="ml-auto rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300 ring-1 ring-inset ring-violet-400/30">AI</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="relative m-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-white/5">
          <Avatar name={user.name} color={user.avatarColor} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <span className={`mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold capitalize ring-1 ring-inset ${roleTone[user.role]}`}>
              {user.role}{user.department ? ` · ${user.department.code}` : ''}
            </span>
          </div>
        </Link>
        <button onClick={signOut} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-[fade_150ms_ease-out]" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] shadow-2xl">
            <button className="absolute right-3 top-6 z-10 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo /></div>
            <div className="hidden min-w-0 lg:block">
              <p className="text-xs font-medium text-slate-400">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <p className="truncate text-sm font-semibold text-slate-800">{current?.label || 'My profile'}</p>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Link to="/ai" className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition hover:brightness-110 sm:inline-flex">
                <Sparkles className="h-4 w-4" /> Ask AI
              </Link>
              <Link to="/announcements" className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" aria-label="Announcements">
                <Bell className="h-5 w-5" />
              </Link>
              <Link to="/profile" className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" aria-label="Settings"><Settings className="h-5 w-5" /></Link>
              <Link to="/profile" className="ml-1 hidden sm:block"><Avatar name={user.name} color={user.avatarColor} size="sm" /></Link>
            </div>
          </div>
        </header>
        <main key={pathname} className="animate-rise mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
