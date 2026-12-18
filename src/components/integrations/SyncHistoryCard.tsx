import { ClipboardList } from 'lucide-react'
import type { SyncRun } from '../../models/types'
import { Badge, Card } from '../ui'
import { fdatetime } from '../../domain/labels'

/** Ejecuciones de sincronización, manuales o automáticas, con sus resultados y errores. */
export function SyncHistoryCard({ runs }: { runs: SyncRun[] }) {
  return (
    <Card title="Historial de sincronizaciones" icon={ClipboardList} pad={false}>
      <div className="divide-y divide-line/70">
        {runs.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
            <span className="w-40 font-medium">{fdatetime(r.at)}</span>
            <Badge tone={r.manual ? 'brand' : 'mute'}>{r.manual ? 'Manual' : 'Automática'}</Badge>
            <span className="text-ink-2">
              {r.newOrders.length} nuevas · {r.updated.length} actualizadas · {r.documents} docs · {r.review} a revisión
            </span>
            {r.errors.length > 0 && <Badge tone="bad">{r.errors.length} error(es)</Badge>}
          </div>
        ))}
      </div>
    </Card>
  )
}
