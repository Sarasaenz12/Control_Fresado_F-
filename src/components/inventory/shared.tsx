import React from 'react'
import { Disc3 } from 'lucide-react'
import type { DiscReference } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, cx } from '../ui'
import { nm } from '../domain'
import { focusOnMount } from '../focus'
import { STOCK_LABEL, STOCK_TONE, minStockOf, stockState } from '../../domain/inventory'

export const opt = (l: { id: string; name: string; active?: boolean }[]) => l.filter((x) => x.active !== false).map((x) => ({ value: x.id, label: x.name }))
export const normQ = (q: string) =>
  q
    .trim()
    .toLowerCase()
    .replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
    .replace(/\s+/g, ' ')

/** Insignia de estado de existencias (verde, naranja o rojo). */
export function StockBadge({ qty, min }: { qty: number; min: number }) {
  const st = stockState(qty, min)
  return (
    <Badge tone={STOCK_TONE[st]} dot>
      {STOCK_LABEL[st]}
    </Badge>
  )
}

/** Campo de número de disco con «#» como prefijo visual. Solo admite dígitos. */
export function DiscNumberInput({
  value,
  onChange,
  error,
  ariaLabel,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  error?: boolean
  ariaLabel: string
  autoFocus?: boolean
}) {
  return (
    <div
      className={cx(
        'flex h-10 items-center overflow-hidden rounded-xl border bg-surface focus-within:ring-2 focus-within:ring-brand/30',
        error ? 'border-bad' : 'border-line',
      )}
    >
      <span className="flex h-full items-center bg-canvas px-2.5 text-base font-bold text-ink-2">#</span>
      <input
        ref={autoFocus ? focusOnMount : undefined}
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={ariaLabel}
        value={value}
        placeholder="252"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
        className="h-full w-full min-w-0 bg-transparent px-2 text-base font-bold tracking-wide outline-none"
      />
    </div>
  )
}

/** Fila de resumen de una referencia (características). */
export function RefSummary({ r, qty, action }: { r: DiscReference; qty?: number; action?: React.ReactNode }) {
  const { s } = useApp()
  const c = s.catalogs
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
      <Disc3 className="h-6 w-6 text-brand" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {r.name}{' '}
          <span className="font-normal text-ink-2">
            · {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
          </span>
        </p>
        <p className="text-xs text-ink-3">
          {nm(c.materials, r.material)} · {nm(c.diameters, r.diameter)} · altura {nm(c.thicknesses, r.thickness)} · color {nm(c.colors, r.color)}
        </p>
      </div>
      {qty !== undefined && (
        <span className="text-right text-sm">
          <b className="text-lg">{qty}</b> <span className="text-ink-3">disponibles</span>
          <span className="block">
            <StockBadge qty={qty} min={minStockOf(s, r)} />
          </span>
        </span>
      )}
      {action}
    </div>
  )
}
