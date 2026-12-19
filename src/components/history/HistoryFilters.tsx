import type { Filters } from '../../models/types'
import { SearchInput } from '../ui'
import { PeriodFilters } from '../PeriodFilters'

/** Búsqueda, periodo y filtros (área, procedimiento, material) del historial, con sus etiquetas para quitarlos. */
export function HistoryFilters({ q, setQ, f, setF }: { q: string; setQ: (q: string) => void; f: Filters; setF: (f: Filters) => void }) {
  return (
    <div className="card mb-4 p-3 sm:p-4">
      <SearchInput value={q} onChange={setQ} placeholder="Orden, paciente, doctor, disco o procedimiento…" />
      <div className="mt-3">
        <PeriodFilters f={f} setF={setF} keys={['area', 'procedure', 'material']} />
      </div>
    </div>
  )
}
