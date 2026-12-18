import { Info } from 'lucide-react'
import type { ChartConfig, Granularity } from '../../models/types'
import { Segmented, cx } from '../ui'
import { DIMENSIONS, dimensionAllowed } from '../../domain/analytics'
import { seriesAllowed } from '../../domain/chartConfig'

/** Agrupación principal (con granularidad si es por fecha) y desglose opcional en series; lo que engañaría queda deshabilitado. */
export function GroupingPicker({ c, set }: { c: ChartConfig; set: (p: Partial<ChartConfig>) => void }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        {DIMENSIONS.map((d) => {
          const why = dimensionAllowed(c.metric, d.id)
          return (
            <button
              key={d.id}
              disabled={!!why}
              title={why ?? ''}
              onClick={() => set({ dimension: d.id })}
              className={cx(
                'rounded-xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40',
                c.dimension === d.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
              )}
            >
              {d.label}
            </button>
          )
        })}
      </div>
      {c.dimension === 'fecha' && (
        <div className="mt-3">
          <Segmented
            value={c.granularity}
            onChange={(g: Granularity) => set({ granularity: g })}
            options={[
              { value: 'dia', label: 'Día' },
              { value: 'semana', label: 'Semana' },
              { value: 'mes', label: 'Mes' },
              { value: 'anio', label: 'Año' },
            ]}
          />
        </div>
      )}
      <p className="mt-3 flex gap-1.5 text-[11px] text-ink-3">
        <Info className="h-3.5 w-3.5 shrink-0" />
        Las combinaciones que producirían gráficas engañosas aparecen deshabilitadas (pasa el cursor para ver el motivo).
      </p>
      <div className="mt-4 border-t border-line pt-3">
        <span className="label">Desglosar por (opcional)</span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => set({ series: undefined })}
            className={cx(
              'rounded-xl border px-3 py-2 text-left text-sm transition',
              !c.series ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
            )}
          >
            Sin desglose
          </button>
          {DIMENSIONS.filter((d) => d.id !== 'fecha').map((d) => {
            const why = seriesAllowed(c, d.id)
            return (
              <button
                key={d.id}
                disabled={!!why}
                title={why ?? ''}
                onClick={() => set({ series: d.id })}
                className={cx(
                  'rounded-xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40',
                  c.series === d.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                )}
              >
                {d.label}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
