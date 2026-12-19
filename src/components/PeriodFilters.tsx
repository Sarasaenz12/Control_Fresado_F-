import { useState } from 'react'
import type { Filters } from '../models/types'
import { useApp } from '../store/store'
import { FilterBar, PeriodRange, activeFilterChips, type FilterKey } from './FilterBar'
import { ActiveFilterChips, FiltersButton } from './ActiveFilters'

/** Periodo, panel de filtros y chips de los filtros activos (con «Limpiar»); lo usan Reportes e Historial. */
export function PeriodFilters({ f, setF, keys }: { f: Filters; setF: (f: Filters) => void; keys: FilterKey[] }) {
  const { s } = useApp()
  const [showFilters, setShowFilters] = useState(false)
  const chips = activeFilterChips(s, f, keys)
  return (
    <div className="no-print">
      <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
        <PeriodRange value={f} onChange={setF} />
        <FiltersButton open={showFilters} onToggle={() => setShowFilters(!showFilters)} count={chips.length} className="col-span-2 sm:col-span-1" />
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
      <ActiveFilterChips items={chips} onRemove={(k) => setF({ ...f, [k]: undefined })} onClear={() => setF({ from: f.from, to: f.to })} className="mt-3" />
    </div>
  )
}
