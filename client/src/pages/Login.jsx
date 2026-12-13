import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/api';
import { Button, Input } from '../components/ui';
import AuthShell from '../components/AuthShell';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name.replace(/^(Dr\.|Prof\.)\s*/, '').split(' ')[0]}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Welcome back</h1>
      <p className="mt-2 text-slate-500">Sign in to continue to your campus dashboard.</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <Input label="Email address" type="email" icon={Mail} required autoComplete="email" placeholder="you@college.edu"
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" icon={Lock} required autoComplete="current-password" placeholder="Enter your password"
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Sign in {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="my-8 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400">
        <div className="h-px flex-1 bg-slate-200" /> New here? <div className="h-px flex-1 bg-slate-200" />
      </div>
      <Link to="/register" className="flex w-full items-center justify-center rounded-xl px-5 py-3 text-[15px] font-semibold text-slate-700 shadow-xs ring-1 ring-inset ring-slate-300 transition hover:bg-slate-50">
        Create an account
      </Link>
      <p className="mt-8 text-center text-xs text-slate-400">Forgot your password? Contact your campus administrator to reset it.</p>
    </AuthShell>
  );
}
