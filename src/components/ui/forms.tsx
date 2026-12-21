import React from 'react'
import { AlertCircle, Search, X } from 'lucide-react'
import { focusOnMount } from '../focus'
import { cx } from './hooks'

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
      {/* Región viva siempre presente: el error se lee cuando aparece, sin cortar a quien escribe. */}
      <span aria-live="polite">
        {error ? (
          <span className="mt-1 flex items-center gap-1 text-xs text-bad">
            <AlertCircle className="h-3.5 w-3.5" />
            {error}
          </span>
        ) : hint ? (
          <span className="mt-1 block text-xs text-ink-3">{hint}</span>
        ) : null}
      </span>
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
            'whitespace-nowrap rounded-lg font-semibold transition touch:min-h-10',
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

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      // En pantallas táctiles el área que recibe el toque se agranda (sin cambiar cómo se ve el interruptor).
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full transition touch:after:absolute touch:after:-inset-2.5 touch:after:content-['']",
        checked ? 'bg-brand' : 'bg-line',
      )}
    >
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}
