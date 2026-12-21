import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, Inbox } from 'lucide-react'
import type { Tone } from '../../domain/labels'
import { cx } from './hooks'

const toneCls: Record<Tone, string> = {
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  bad: 'bg-bad-bg text-bad',
  info: 'bg-info-bg text-info',
  mute: 'bg-mute-bg text-mute',
  brand: 'bg-brand-50 text-brand',
}

export function Badge({ tone = 'mute', children, dot, className }: { tone?: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx('chip', toneCls[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Card({
  title,
  icon: Icon,
  action,
  children,
  className,
  pad = true,
  subtitle,
}: {
  title?: React.ReactNode
  icon?: React.ElementType
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  pad?: boolean
  subtitle?: React.ReactNode
}) {
  return (
    <section className={cx('card', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              {Icon && <Icon className="h-[18px] w-[18px] text-brand" />}
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cx(pad && 'p-4 sm:p-5', pad && (title || action) && 'pt-3 sm:pt-3')}>{children}</div>
    </section>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  section,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  back?: React.ReactNode
  section?: boolean
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 flex-1 basis-72">
        {back}
        {section ? (
          <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        ) : (
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
        )}
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ icon: Icon = Inbox, title, body, action }: { icon?: React.ElementType; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand">
        <Icon className="h-6 w-6" />
      </div>
      <p className="font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-ink-2">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-2">
      <Loader2 className="h-5 w-5 animate-spin text-brand" />
      {label}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-line/70', className)} />
}

export function Progress({ value, tone = 'brand', className }: { value: number; tone?: 'brand' | 'ok' | 'warn' | 'bad'; className?: string }) {
  const c = { brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone]
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-canvas', className)}>
      <div className={cx('h-full rounded-full transition-all duration-500', c)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function Alert({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'warn' | 'bad' | 'ok'
  title?: string
  children?: React.ReactNode
  action?: React.ReactNode
}) {
  const Icon = { info: Info, warn: AlertTriangle, bad: AlertCircle, ok: CheckCircle2 }[tone]
  return (
    // Un error se anuncia en cuanto aparece; los demás avisos se leen al llegar a ellos, sin interrumpir.
    <div role={tone === 'bad' ? 'alert' : undefined} className={cx('flex gap-3 rounded-xl px-3.5 py-3 text-sm', toneCls[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && 'mt-0.5', 'text-ink-2')}>{children}</div>}
      </div>
      {action}
    </div>
  )
}

export function Kpi({
  label,
  value,
  icon: Icon,
  hint,
  tone,
  onClick,
  active,
}: {
  label: string
  value: React.ReactNode
  icon: React.ElementType
  hint?: React.ReactNode
  tone?: Tone
  onClick?: () => void
  active?: boolean
}) {
  const T = onClick ? 'button' : 'div'
  return (
    <T
      onClick={onClick}
      className={cx(
        'card flex w-full flex-col gap-2 p-4 text-left transition',
        onClick && 'hover:border-brand/30 hover:shadow-pop',
        active && 'ring-2 ring-brand/30',
      )}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-ink-2">
        <span className={cx('flex h-7 w-7 items-center justify-center rounded-lg', tone ? toneCls[tone] : 'bg-brand-50 text-brand')}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="leading-tight">{label}</span>
      </div>
      <div className="text-2xl font-semibold tracking-tight text-ink">{value}</div>
      {hint && <div className="text-xs text-ink-3">{hint}</div>}
    </T>
  )
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-1.5 overflow-x-auto">
      {steps.map((s, i) => (
        <li key={s} className="flex shrink-0 items-center gap-1.5">
          <span
            className={cx(
              'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold',
              i < current ? 'bg-brand text-white' : i === current ? 'bg-accent text-white' : 'bg-canvas text-ink-3',
            )}
          >
            {i < current ? '✓' : i + 1}
          </span>
          <span className={cx('hidden text-xs font-medium lg:inline', i === current ? 'text-ink' : 'text-ink-3')}>{s}</span>
          {i < steps.length - 1 && <span className="h-px w-4 bg-line lg:w-6" />}
        </li>
      ))}
    </ol>
  )
}

export function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'ok' | 'bad' | 'warn' }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5">
      <div className="text-[11px] font-medium text-ink-3">{label}</div>
      <div className={cx('mt-0.5 text-lg font-semibold', tone === 'ok' && 'text-ok', tone === 'bad' && 'text-bad', tone === 'warn' && 'text-warn')}>
        {value}
      </div>
    </div>
  )
}
