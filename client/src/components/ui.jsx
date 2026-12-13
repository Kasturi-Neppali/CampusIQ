import { useEffect, useId, useState } from 'react';
import { Loader2, X, Inbox, Eye, EyeOff } from 'lucide-react';
import { initials } from '../lib/format';

const cx = (...c) => c.filter(Boolean).join(' ');

export function Card({ className, children, ...p }) {
  return <div className={cx('rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)]', className)} {...p}>{children}</div>;
}

export function CardHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex items-center gap-3">
        {Icon && <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100"><Icon className="h-[18px] w-[18px]" /></div>}
        <div>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const variants = {
  primary: 'bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-sm shadow-brand-600/25 ring-1 ring-inset ring-white/10 hover:from-brand-600 hover:to-brand-700',
  secondary: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 shadow-xs hover:bg-slate-50 hover:ring-slate-400',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
  ai: 'bg-gradient-to-r from-violet-600 via-indigo-600 to-brand-600 text-white shadow-md shadow-violet-600/25 hover:brightness-110',
};

export function Button({ variant = 'primary', size = 'md', loading, icon: Icon, className, children, ...p }) {
  const sizes = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-4 py-2.5 text-sm', lg: 'px-5 py-3 text-[15px]' };
  return (
    <button
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 disabled:pointer-events-none disabled:opacity-60', variants[variant], sizes[size], className)}
      disabled={loading || p.disabled}
      {...p}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

const fieldCls = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500';

export function Field({ label, hint, children, className, htmlFor }) {
  const Wrapper = htmlFor ? 'div' : 'label';
  return (
    <Wrapper className={cx('block', className)}>
      {label && (htmlFor
        ? <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
        : <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>)}
      {children}
      {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </Wrapper>
  );
}

/**
 * Text input. `icon` adds a leading icon. type="password" automatically gets
 * an eye button to show or hide what is typed.
 */
export function Input({ label, hint, className, icon: Icon, type = 'text', id, ...p }) {
  const [show, setShow] = useState(false);
  const autoId = useId();
  const inputId = id || autoId;
  const isPassword = type === 'password';
  return (
    <Field label={label} hint={hint} className={className} htmlFor={inputId}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
        <input id={inputId} type={isPassword && show ? 'text' : type} className={cx(fieldCls, Icon && 'pl-10', isPassword && 'pr-11')} {...p} />
        {isPassword && (
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
            title={show ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </Field>
  );
}

/** Four-segment password strength bar with a text label. */
export function PasswordStrength({ password }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;
  const levels = [['Too weak', 'bg-rose-500', 'text-rose-600'], ['Weak', 'bg-rose-500', 'text-rose-600'], ['Fair', 'bg-amber-500', 'text-amber-600'], ['Good', 'bg-emerald-500', 'text-emerald-600'], ['Strong', 'bg-emerald-600', 'text-emerald-700']];
  const [text, bar, color] = levels[password.length < 6 ? 0 : Math.max(score, 1)];
  const filled = password.length < 6 ? 1 : Math.max(score, 1);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors', i < filled ? bar : 'bg-slate-200')} />)}</div>
      <p className={cx('mt-1 text-xs font-medium', color)}>{text}{score < 3 && password.length >= 6 ? ' · add numbers, symbols or capitals' : ''}</p>
    </div>
  );
}
export const Textarea = ({ label, hint, className, ...p }) => <Field label={label} hint={hint} className={className}><textarea className={fieldCls} rows={4} {...p} /></Field>;
export function Select({ label, hint, className, options = [], placeholder, ...p }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select className={cx(fieldCls, 'appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-10')} style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2394a3b8' stroke-width='2'%3e%3cpath stroke-linecap='round' stroke-linejoin='round' d='m6 9 6 6 6-6'/%3e%3c/svg%3e")` }} {...p}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

const badgeTones = {
  gray: 'bg-slate-50 text-slate-700 ring-slate-200', blue: 'bg-sky-50 text-sky-700 ring-sky-200', green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200', red: 'bg-rose-50 text-rose-700 ring-rose-200', violet: 'bg-violet-50 text-violet-700 ring-violet-200', brand: 'bg-brand-50 text-brand-700 ring-brand-200',
};
export const Badge = ({ tone = 'gray', children, className }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', badgeTones[tone], className)}>{typeof children === 'string' ? children.charAt(0).toUpperCase() + children.slice(1) : children}</span>
);

export const Spinner = ({ className }) => <Loader2 className={cx('h-6 w-6 animate-spin text-brand-600', className)} />;
export const PageLoader = () => <div className="flex h-64 items-center justify-center"><Spinner /></div>;

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 p-3.5 ring-1 ring-slate-200"><Icon className="h-6 w-6 text-slate-400" /></div>
      <p className="font-medium text-slate-700">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      {message}
      {onRetry && <button className="ml-2 font-semibold underline" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm animate-[fade_150ms_ease-out] sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('w-full rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5 animate-[pop_180ms_ease-out]', wide ? 'max-w-3xl' : 'max-w-lg')} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = 'brand' }) {
  const tones = {
    brand: ['from-brand-500 to-indigo-600', 'shadow-brand-500/30', 'from-brand-500/10'],
    green: ['from-emerald-500 to-teal-600', 'shadow-emerald-500/30', 'from-emerald-500/10'],
    amber: ['from-amber-400 to-orange-500', 'shadow-amber-500/30', 'from-amber-500/10'],
    sky: ['from-sky-500 to-blue-600', 'shadow-sky-500/30', 'from-sky-500/10'],
    rose: ['from-rose-500 to-pink-600', 'shadow-rose-500/30', 'from-rose-500/10'],
    violet: ['from-violet-500 to-purple-600', 'shadow-violet-500/30', 'from-violet-500/10'],
  }[tone];
  return (
    <Card className="group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/60">
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{value ?? '—'}</p>
          {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
        </div>
        {Icon && <div className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg', tones[0], tones[1])}><Icon className="h-5 w-5" /></div>}
      </div>
    </Card>
  );
}

export function Avatar({ name, color = '#6366f1', size = 'md' }) {
  const s = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-14 w-14 text-lg' }[size];
  return <div className={cx('flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white shadow-sm', s)} style={{ background: color }}>{initials(name)}</div>;
}

export function Table({ columns, rows, rowKey = (r) => r._id, empty = 'No records found', onRowClick }) {
  if (!rows?.length) return <EmptyState title={empty} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
          <tr>{columns.map((c) => <th key={c.key} className={cx('px-4 py-3 font-semibold', c.className)}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={rowKey(r)} className={cx('transition-colors hover:bg-brand-50/40', onRowClick && 'cursor-pointer')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
              {columns.map((c) => <td key={c.key} className={cx('px-4 py-3', c.className)}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Colour-plus-label pill for a percentage against the 75% attendance rule. */
export function PercentBadge({ value, threshold = 75 }) {
  if (value === null || value === undefined) return <Badge>n/a</Badge>;
  const tone = value >= threshold ? 'green' : value >= threshold - 10 ? 'amber' : 'red';
  const label = value >= threshold ? '' : value >= threshold - 10 ? ' · low' : ' · shortage';
  return <Badge tone={tone}>{value}%{label}</Badge>;
}
