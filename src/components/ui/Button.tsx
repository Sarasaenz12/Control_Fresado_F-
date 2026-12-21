import React from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from './hooks'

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
  const s = { sm: 'h-8 touch:h-10 px-3 text-xs gap-1.5 rounded-lg', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl' }[
    size
  ]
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
        'inline-flex h-9 w-9 shrink-0 touch:h-10 touch:w-10 items-center justify-center rounded-xl text-ink-2 transition hover:bg-canvas hover:text-ink disabled:opacity-40',
        className,
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  )
}
