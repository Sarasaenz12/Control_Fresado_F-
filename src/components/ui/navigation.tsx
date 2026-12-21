import React from 'react'
import { cx } from './hooks'
import { ArrowLeft } from 'lucide-react'
import { Button } from './Button'

/** «← Volver a …» de las fichas y editores; en pantallas táctiles es lo bastante alto para tocarlo con el pulgar. */
export function BackButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand touch:min-h-10">
      <ArrowLeft className="h-4 w-4" />
      {children}
    </button>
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
