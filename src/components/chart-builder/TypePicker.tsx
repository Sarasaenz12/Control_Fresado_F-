import type { ChartConfig } from '../../models/types'
import { cx } from '../ui'
import { CHART_TYPES } from '../../domain/analytics'
import { seriesTypeAllowed } from '../../domain/chartConfig'
import { TYPE_ICON } from './chartTypes'

/** Tipo de gráfica; los que no encajan con la agrupación o las series quedan deshabilitados. */
export function TypePicker({ c, set }: { c: ChartConfig; set: (p: Partial<ChartConfig>) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {CHART_TYPES.map((t) => {
        const why = seriesTypeAllowed(t.id, c)
        const I = TYPE_ICON[t.id]
        return (
          <button
            key={t.id}
            disabled={!!why}
            title={why ?? t.label}
            onClick={() => set({ type: t.id })}
            className={cx(
              'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[10px] font-medium transition disabled:cursor-not-allowed disabled:opacity-30',
              c.type === t.id ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2 hover:border-brand/40',
            )}
          >
            <I className="h-5 w-5" />
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
