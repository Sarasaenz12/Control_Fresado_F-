import { Badge } from '../ui'
import type { MillingRow } from '../../domain/millingImport'

/** Filas del archivo con su estado y los motivos (fila 2 = primera fila de datos). */
export function RowList({ rows, empty }: { rows: MillingRow[]; empty: string }) {
  if (!rows.length) return empty ? <p className="rounded-xl bg-ok-bg px-3 py-2.5 text-sm text-ok">{empty}</p> : null
  const tone = { valido: 'ok', duplicado: 'mute', incompleto: 'warn', revision: 'bad' } as const
  const label = { valido: 'Válido', duplicado: 'Duplicado', incompleto: 'Incompleto', revision: 'Revisión' }
  return (
    <div className="max-h-[40vh] divide-y divide-line/70 overflow-auto rounded-xl border border-line">
      {rows.map((r) => (
        <div key={r.i} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
          <span className="w-12 text-xs text-ink-3">Fila {r.i + 2}</span>
          <Badge tone={tone[r.status]}>{label[r.status]}</Badge>
          <span className="flex-1 text-xs">{Object.values(r.raw).filter(Boolean).slice(1, 8).join(' · ')}</span>
          {r.issues.length > 0 && <span className="w-full pl-14 text-xs text-ink-2">{r.issues.join(' · ')}</span>}
        </div>
      ))}
    </div>
  )
}
