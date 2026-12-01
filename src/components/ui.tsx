import React from 'react'
import { BadgeCheck, Loader2 } from 'lucide-react'
import { cx, initials } from '../lib/utils'
import type { User } from '../lib/types'

export function Logo({ size = 36, withWordmark = true }: { size?: number; withWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img src="/logo.svg" alt="MUSK logo" width={size} height={size} className="rounded-lg" />
      {withWordmark && (
        <span className="leading-none">
          <span className="text-[22px] font-extrabold tracking-tight text-navy-900 dark:text-white">MUSK</span>
          <span className="block text-[10px] font-medium tracking-[0.18em] uppercase text-royal">Everything connects</span>
        </span>
      )}
    </span>
  )
}

export function Avatar({ user, size = 40, showOnline = false, className }: { user: Pick<User, 'displayName' | 'avatarColor' | 'avatarUrl' | 'online' | 'verified'> | null | undefined; size?: number; showOnline?: boolean; className?: string }) {
  if (!user) return <span className={cx('inline-flex items-center justify-center rounded-full bg-slate-300 dark:bg-navy-700 text-slate-600', className)} style={{ width: size, height: size }}>?</span>
  return (
    <span className={cx('relative inline-flex shrink-0', className)}>
      {user.avatarUrl ? (
        <img src={user.avatarUrl} alt={user.displayName} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
      ) : (
        <span className="inline-flex items-center justify-center rounded-full text-white font-semibold" style={{ width: size, height: size, background: user.avatarColor, fontSize: size * 0.38 }}>{initials(user.displayName)}</span>
      )}
      {showOnline && user.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success border-2 border-white dark:border-navy-950" aria-label="Online" />}
    </span>
  )
}

export function VerifiedBadge({ size = 14 }: { size?: number }) {
  return <BadgeCheck size={size} className="inline text-royal shrink-0" aria-label="Verified" />
}

export function Btn({ variant = 'primary', className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' }) {
  const styles = {
    primary: 'bg-navy-900 text-white shadow-soft hover:bg-navy-800 disabled:opacity-50',
    secondary: 'bg-white text-navy-900 border border-border hover:bg-mist disabled:opacity-50 dark:bg-navy-800 dark:text-white dark:border-navy-700 dark:hover:bg-navy-700',
    ghost: 'text-royal hover:bg-lightblue disabled:opacity-50 dark:hover:bg-navy-800',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50',
    outline: 'border border-border text-navy-900 hover:bg-mist disabled:opacity-50 dark:border-navy-700 dark:text-slate-100 dark:hover:bg-navy-800',
  } as const
  return <button className={cx('inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors active:scale-[0.98]', styles[variant], className)} {...props} />
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-xl border border-border bg-white shadow-soft dark:border-navy-700 dark:bg-navy-900', className)} {...props} />
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100', props.className)} />
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx('w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100 resize-y', props.className)} />
}

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-textgrey dark:text-slate-400">{children}</label>
}

export function Badge({ children, tone = 'royal', className }: { children: React.ReactNode; tone?: 'royal' | 'lightblue' | 'green' | 'amber' | 'rose' | 'slate'; className?: string }) {
  // Tones are named for the navy/royal design system: 'royal' is the
  // royal-blue tint, 'lightblue' the pale-blue tint. (The old tone names
  // 'violet' and 'cyan' were renamed to these — same rendered colours.)
  const tones = {
    royal: 'bg-royal/10 text-royal dark:bg-royal/20 dark:text-blue-300',
    lightblue: 'bg-lightblue text-navy-800 dark:bg-navy-800 dark:text-blue-200',
    green: 'bg-success/10 text-success dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    rose: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
    slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  } as const
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label ?? 'Toggle'} onClick={() => onChange(!checked)} className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-royal' : 'bg-slate-300 dark:bg-navy-700')}>
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close dialog" className="absolute inset-0 bg-navy-950/60" onClick={onClose} />
      <div className={cx('relative w-full rounded-t-2xl sm:rounded-2xl bg-white dark:bg-navy-900 shadow-lift animate-fadeUp max-h-[90vh] overflow-y-auto p-5 sm:p-6', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-2 text-slate-500 hover:bg-mist dark:hover:bg-navy-800">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('animate-spin', className)} size={18} />
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton rounded-[10px]', className)} aria-hidden="true" />
}

export function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800">{icon}</div>
      <h3 className="text-base font-bold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-textgrey dark:text-slate-400">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Toasts({ toasts, onDismiss }: { toasts: { id: string; title: string; body?: string; kind: string }[]; onDismiss: (id: string) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-20 md:bottom-6 right-4 z-[70] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => onDismiss(t.id)} className={cx('pointer-events-auto rounded-xl border px-4 py-3 text-left shadow-lift animate-fadeUp', t.kind === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100 dark:border-rose-800' : 'border-border bg-white text-slate-900 dark:border-navy-700 dark:bg-navy-800 dark:text-white')}>
          <span className="block text-sm font-semibold">{t.title}</span>
          {t.body && <span className="mt-0.5 block text-xs opacity-80">{t.body}</span>}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-textgrey dark:text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-textgrey dark:text-slate-400">{sub}</p>}
    </Card>
  )
}
