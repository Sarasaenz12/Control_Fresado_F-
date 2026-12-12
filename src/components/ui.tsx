// ===== Componentes visuales reutilizables =====
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, Search, X, Inbox } from 'lucide-react'
import type { Tone } from '../domain/labels'
import { activateOnKey, focusOnMount } from './focus'

export const cx = (...c: (string | number | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}
export const useIsMobile = () => useMedia('(max-width: 767px)')

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  loading,
  className,
  children,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; icon?: React.ElementType; loading?: boolean }) {
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-600 active:bg-brand-700 shadow-sm',
    accent: 'bg-accent text-white hover:bg-accent-600 shadow-sm',
    secondary: 'bg-surface text-ink border border-line hover:bg-canvas hover:border-ink-3/40',
    ghost: 'text-ink-2 hover:bg-canvas hover:text-ink',
    danger: 'bg-bad text-white hover:brightness-95',
  }[variant]
  const s = { sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl' }[size]
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={cx(
        'inline-flex items-center justify-center font-semibold transition select-none disabled:opacity-50 disabled:pointer-events-none',
        v,
        s,
        className,
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} /> : null}
      {children}
    </button>
  )
}
export function IconButton({ icon: Icon, label, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: React.ElementType; label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...p}
      className={cx(
        'inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-2 transition hover:bg-canvas hover:text-ink disabled:opacity-40',
        className,
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  )
}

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

export function Field({
  label,
  error,
  hint,
  children,
  className,
  required,
}: {
  label: string
  error?: string
  hint?: string
  children: React.ReactNode
  className?: string
  required?: boolean
}) {
  return (
    <label className={cx('block', className)}>
      <span className="label">
        {label}
        {required && <span className="text-bad"> *</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1 flex items-center gap-1 text-xs text-bad">
          <AlertCircle className="h-3.5 w-3.5" />
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-ink-3">{hint}</span>
      ) : null}
    </label>
  )
}
export function Select({
  value,
  onChange,
  options,
  placeholder,
  className,
  ...p
}: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder?: string; className?: string } & Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'onChange'
>) {
  return (
    <select
      {...p}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cx(
        'input appearance-none bg-[url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2389979B%27 stroke-width=%272.5%27><path d=%27M6 9l6 6 6-6%27/></svg>")] bg-[right_12px_center] bg-no-repeat pr-8',
        className,
      )}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  autoFocus?: boolean
}) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
      <input
        ref={autoFocus ? focusOnMount : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-9 pr-8"
      />
      {value && (
        <button
          aria-label="Limpiar búsqueda"
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex rounded-xl bg-canvas p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'whitespace-nowrap rounded-lg font-semibold transition',
            size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs',
            value === o.value ? 'bg-surface text-brand shadow-card' : 'text-ink-2 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T
  onChange: (v: T) => void
  tabs: { value: T; label: string; count?: number; icon?: React.ElementType }[]
}) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={cx(
              'relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition',
              value === t.value ? 'text-brand' : 'text-ink-2 hover:text-ink',
            )}
          >
            {t.icon && <t.icon className="h-4 w-4" />}
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className={cx('rounded-full px-1.5 text-[10px] font-bold', value === t.value ? 'bg-brand text-white' : 'bg-canvas text-ink-2')}>
                {t.count}
              </span>
            )}
            {value === t.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
          </button>
        ))}
      </div>
    </div>
  )
}

let openModals = 0
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  subtitle?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    openModals++
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', on)
      openModals = Math.max(0, openModals - 1)
      if (!openModals) document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-5xl' }[size]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] anim-in" role="presentation" onClick={onClose} />
      <div
        className={cx(
          'relative flex max-h-[92dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-pop anim-up sm:rounded-2xl sm:anim-in',
          w,
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" />
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Cerrar" onClick={onClose} className="-mr-2 -mt-1" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line px-5 py-3 pb-safe sm:flex-row sm:justify-end">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

/** Confirmación de acción sensible; opcionalmente exige un motivo. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = 'Confirmar',
  danger,
  requireReason,
  reasonLabel = 'Motivo del cambio',
}: {
  open: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  title: string
  body?: React.ReactNode
  confirmLabel?: string
  danger?: boolean
  requireReason?: boolean
  reasonLabel?: string
}) {
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setReason('')
      setErr('')
    }
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              if (requireReason && reason.trim().length < 5) {
                setErr('Describe el motivo (mínimo 5 caracteres).')
                return
              }
              onConfirm(reason.trim())
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {body && <div className="text-sm text-ink-2">{body}</div>}
      {requireReason && (
        <Field label={reasonLabel} error={err} className="mt-4" required>
          <textarea
            ref={focusOnMount}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="input h-auto py-2"
            placeholder="Ej.: Se digitó el disco equivocado al verificar."
          />
        </Field>
      )}
    </Modal>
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
    <div className={cx('flex gap-3 rounded-xl px-3.5 py-3 text-sm', toneCls[tone])}>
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

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand' : 'bg-line')}
    >
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

/** Tabla responsive: en celular se transforma en tarjetas. */
/** Paginador: «1–15 de 120», número de página y Anterior / Siguiente. */
export function Pager({
  page,
  total,
  pageSize,
  onPage,
  className,
}: {
  page: number
  total: number
  pageSize: number
  onPage: (p: number) => void
  className?: string
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <div className={cx('flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-ink-2', className)}>
      <span>
        {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} de {total}
      </span>
      <div className="flex items-center gap-1.5">
        <Button size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <span className="px-1 tabular-nums">
          {page + 1} / {pages}
        </span>
        <Button size="sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
          Siguiente
        </Button>
      </div>
    </div>
  )
}

export function DataTable<T>({
  rows,
  columns,
  onRow,
  mobileCard,
  empty,
  rowKey,
  pageSize = 15,
}: {
  rows: T[]
  columns: { key: string; label: string; render: (r: T) => React.ReactNode; className?: string; align?: 'right' }[]
  onRow?: (r: T) => void
  mobileCard: (r: T) => React.ReactNode
  empty?: React.ReactNode
  rowKey: (r: T) => string
  pageSize?: number
}) {
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [rows.length])
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const view = rows.slice(page * pageSize, page * pageSize + pageSize)
  if (!rows.length) return <>{empty ?? <Empty title="Sin resultados" body="Ajusta los filtros o la búsqueda." />}</>
  return (
    <div>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead className="border-b border-line bg-canvas/60">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cx('th', c.align === 'right' && 'text-right', c.className)}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {view.map((r) => (
              <tr key={rowKey(r)} onClick={() => onRow?.(r)} className={cx('transition', onRow && 'cursor-pointer hover:bg-brand-50/50')}>
                {columns.map((c) => (
                  <td key={c.key} className={cx('td', c.align === 'right' && 'text-right tabular-nums', c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-line/70 md:hidden">
        {view.map((r) => (
          <div
            key={rowKey(r)}
            role={onRow ? 'button' : undefined}
            tabIndex={onRow ? 0 : undefined}
            onClick={() => onRow?.(r)}
            onKeyDown={onRow ? activateOnKey(() => onRow(r)) : undefined}
            className={cx('px-4 py-3.5', onRow && 'active:bg-canvas')}
          >
            {mobileCard(r)}
          </div>
        ))}
      </div>
      <Pager page={page} total={rows.length} pageSize={pageSize} onPage={setPage} />
    </div>
  )
}

export function Toasts({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; tone: 'ok' | 'bad' | 'info' | 'warn'; title: string; body?: string }[]
  onDismiss: (id: string) => void
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-auto md:left-auto md:right-5 md:top-5 md:items-end">
      {toasts.map((t) => {
        const Icon = { ok: CheckCircle2, bad: AlertCircle, info: Info, warn: AlertTriangle }[t.tone]
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-pop anim-in"
          >
            <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', { ok: 'text-ok', bad: 'text-bad', info: 'text-info', warn: 'text-warn' }[t.tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.body && <p className="mt-0.5 text-xs text-ink-2">{t.body}</p>}
            </div>
            <button aria-label="Cerrar aviso" onClick={() => onDismiss(t.id)} className="text-ink-3 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
