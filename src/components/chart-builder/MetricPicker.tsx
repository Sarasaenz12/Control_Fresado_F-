import { Check } from 'lucide-react'
import type { Metric } from '../../models/types'
import { cx } from '../ui'
import { METRICS, isInventoryMetric } from '../../domain/analytics'

const GROUPS = [
  { t: 'Producción y fresado', l: METRICS.filter((m) => !isInventoryMetric(m.id)) },
  { t: 'Inventario de discos', l: METRICS.filter((m) => isInventoryMetric(m.id)) },
]

/** Métrica de la gráfica, en dos grupos: producción e inventario. */
export function MetricPicker({ value, onChange }: { value: Metric; onChange: (m: Metric) => void }) {
  return (
    <>
      {GROUPS.map((g) => (
        <div key={g.t} className="mb-3 last:mb-0">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{g.t}</p>
          <div className="grid gap-1.5">
            {g.l.map((m) => (
              <button
                key={m.id}
                onClick={() => onChange(m.id)}
                className={cx(
                  'flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition',
                  value === m.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                )}
              >
                {m.label}
                {value === m.id && <Check className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}
