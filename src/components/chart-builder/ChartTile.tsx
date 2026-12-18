import { Copy, PencilLine, Trash2 } from 'lucide-react'
import type { ChartConfig } from '../../models/types'
import { go } from '../../store/store'
import { ChartCard } from '../charts'
import { chartSubtitle } from '../../domain/chartConfig'
import { ConfiguredChart } from './ConfiguredChart'

/** Gráfica guardada en Mis gráficas, con editar, duplicar y eliminar. */
export function ChartTile({ c, onDuplicate, onDelete }: { c: ChartConfig; onDuplicate: () => void; onDelete: () => void }) {
  return (
    <ChartCard
      title={c.name}
      subtitle={<span className="flex flex-wrap items-center gap-1.5">{chartSubtitle(c)}</span>}
      action={
        <div className="flex">
          <button
            className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink"
            title="Editar"
            aria-label="Editar"
            onClick={() => go('/graficas/' + c.id)}
          >
            <PencilLine className="h-4 w-4" />
          </button>
          <button className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink" title="Duplicar" aria-label="Duplicar" onClick={onDuplicate}>
            <Copy className="h-4 w-4" />
          </button>
          <button className="rounded-lg p-2 text-ink-3 hover:bg-bad-bg hover:text-bad" title="Eliminar" aria-label="Eliminar" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <ConfiguredChart c={c} />
    </ChartCard>
  )
}
