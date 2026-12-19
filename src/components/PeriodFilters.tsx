import { useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import type { Filters } from '../models/types'
import { useApp } from '../store/store'
import { Button, cx } from './ui'
import { FilterBar, PeriodRange, activeFilterChips, type FilterKey } from './FilterBar'

/** Periodo, panel de filtros y chips de los filtros activos (con «Limpiar»); lo usan Reportes e Historial. */
export function PeriodFilters({ f, setF, keys }: { f: Filters; setF: (f: Filters) => void; keys: FilterKey[] }) {
  const { s } = useApp()
  const [showFilters, setShowFilters] = useState(false)
  const chips = activeFilterChips(s, f, keys)
  return (
    <div className="no-print">
      <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
        <PeriodRange value={f} onChange={setF} />
        <Button
          icon={SlidersHorizontal}
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          className={cx('col-span-2 sm:col-span-1', chips.length > 0 && 'border-brand text-brand')}
        >
          Filtros{chips.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{chips.length}</span>}
        </Button>
      </div>
      {showFilters && (
        <div className="mt-3 rounded-xl bg-canvas/60 p-3 anim-in">
          <FilterBar
            s={s}
            value={{ ...f, from: undefined, to: undefined }}
            onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
            keys={keys.filter((k) => k !== 'fecha')}
          />
        </div>
      )}
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {chips.map(([k, label, val]) => (
            <button
              key={k}
              onClick={() => setF({ ...f, [k]: undefined })}
              title={`Quitar filtro ${label}`}
              className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
            >
              {label}: {val}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button onClick={() => setF({ from: f.from, to: f.to })} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
            Limpiar
          </button>
        </div>
      )}
    </div>
  )
}
