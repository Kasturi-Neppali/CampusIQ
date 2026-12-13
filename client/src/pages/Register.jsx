import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { GraduationCap, Presentation, ShieldCheck, CheckCircle2, User, Mail, Lock, Hash, KeyRound, BadgeCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../lib/api';
import { Button, Input, Select, PasswordStrength } from '../components/ui';
import AuthShell from '../components/AuthShell';

const ROLES = [
  { value: 'student', label: 'Student', icon: GraduationCap, text: 'Classes, assignments & results' },
  { value: 'faculty', label: 'Faculty', icon: Presentation, text: 'Teach, take attendance, grade' },
  { value: 'admin', label: 'Admin', icon: ShieldCheck, text: 'Manage the campus (code needed)' },
];
const DESIGNATIONS = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Visiting Faculty'];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [depts, setDepts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    role: 'student', name: '', email: '', password: '', confirm: '', phone: '',
    department: '', semester: '', section: '', rollNumber: '', employeeId: '', designation: '', adminCode: '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const mismatch = form.confirm && form.password !== form.confirm;

  // Load departments now, and again whenever the tab regains focus, so the list
  // is never stale (e.g. after an admin adds a department or the server restarts).
  const loadDepts = useCallback(() => {
    api.get('/auth/departments', { headers: { 'Cache-Control': 'no-cache' } })
      .then((r) => {
        setDepts(r.data);
        // Drop a selection that no longer exists
        setForm((f) => (f.department && !r.data.some((d) => d._id === f.department) ? { ...f, department: '' } : f));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadDepts();
    window.addEventListener('focus', loadDepts);
    return () => window.removeEventListener('focus', loadDepts);
  }, [loadDepts]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast.error('Passwords do not match');
    setLoading(true);
    try {
      const { confirm, ...body } = form;
      const user = await register(body);
      toast.success(`Welcome to SmartCampus AI, ${user.name.split(' ')[0]}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  const deptOptions = depts.map((d) => ({ value: d._id, label: `${d.code} – ${d.name}` }));

  return (
    <AuthShell wide>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Create your account</h1>
      <p className="mt-2 text-slate-500">Join your campus on SmartCampus AI in under a minute.</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Register as</legend>
          <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Role">
            {ROLES.map(({ value, label, icon: Icon, text }) => {
              const active = form.role === value;
              return (
                <button key={value} type="button" role="radio" aria-checked={active} onClick={() => setForm({ ...form, role: value })}
                  className={`relative rounded-2xl border p-3 text-left transition duration-150 sm:p-4 ${active
                    ? 'border-brand-500 bg-gradient-to-b from-brand-50 to-white shadow-md shadow-brand-500/10 ring-4 ring-brand-100'
                    : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm'}`}>
                  {active && <CheckCircle2 className="absolute right-2.5 top-2.5 h-4 w-4 text-brand-600" />}
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-md shadow-brand-500/30' : 'bg-slate-100 text-slate-500'}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <p className={`mt-2.5 text-sm font-semibold ${active ? 'text-brand-800' : 'text-slate-800'}`}>{label}</p>
                  <p className="mt-0.5 hidden text-xs leading-snug text-slate-500 sm:block">{text}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" icon={User} required autoComplete="name" placeholder="Your full name" value={form.name} onChange={set('name')} />
          <Input label="Email address" type="email" icon={Mail} required autoComplete="email" placeholder="you@college.edu" value={form.email} onChange={set('email')} />
        </div>

        {form.role !== 'admin' && (
          <Select label="Department" required value={form.department} onChange={set('department')} onFocus={loadDepts} options={deptOptions} placeholder="Select your department" />
        )}

        {form.role === 'student' && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.4fr_1fr_0.8fr]">
            <Input className="col-span-2 sm:col-span-1" label="Roll number" icon={Hash} required value={form.rollNumber} onChange={set('rollNumber')} placeholder="Enter your roll number" />
            <Select label="Semester" required value={form.semester} onChange={set('semester')} placeholder="Select" options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: s, label: `Semester ${s}` }))} />
            <Input label="Section" value={form.section} onChange={set('section')} placeholder="Section" maxLength={3} />
          </div>
        )}

        {form.role === 'faculty' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Designation" value={form.designation} onChange={set('designation')} placeholder="Select designation" options={DESIGNATIONS.map((d) => ({ value: d, label: d }))} />
            <Input label="Employee ID" icon={BadgeCheck} value={form.employeeId} onChange={set('employeeId')} placeholder="Enter your employee ID" />
          </div>
        )}

        {form.role === 'admin' && (
          <Input label="Admin access code" type="password" icon={KeyRound} required value={form.adminCode} onChange={set('adminCode')}
            placeholder="Enter the access code" hint="Provided by your institution's system administrator." />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Input label="Password" type="password" icon={Lock} required minLength={6} autoComplete="new-password" placeholder="Min. 6 characters" value={form.password} onChange={set('password')} />
            <PasswordStrength password={form.password} />
          </div>
          <div>
            <Input label="Confirm password" type="password" icon={Lock} required autoComplete="new-password" placeholder="Re-enter password" value={form.confirm} onChange={set('confirm')} />
            {form.confirm && <p className={`mt-2 text-xs font-medium ${mismatch ? 'text-rose-600' : 'text-emerald-600'}`}>{mismatch ? 'Passwords do not match' : 'Passwords match'}</p>}
          </div>
        </div>

        <Button type="submit" loading={loading} className="w-full" size="lg" disabled={mismatch}>
          Create account {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
