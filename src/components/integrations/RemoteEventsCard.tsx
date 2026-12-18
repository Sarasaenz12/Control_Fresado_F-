import { CheckCircle2, Sheet } from 'lucide-react'
import type { RemoteEvent } from '../../models/types'
import { Badge, Card, Empty } from '../ui'
import { remoteEventLabel } from '../../domain/syncView'

/** Cambios en espera en la fuente externa (simulada): se aplican al sincronizar. */
export function RemoteEventsCard({ remote }: { remote: RemoteEvent[] }) {
  return (
    <Card title="Cambios en espera en Google Sheets" icon={Sheet} subtitle="Simulación de la fuente externa: se aplican al sincronizar">
      {remote.length ? (
        <ul className="divide-y divide-line/70">
          {remote.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="h-2 w-2 rounded-full bg-info" />
              <span className="flex-1">{remoteEventLabel(e)}</span>
              {'failed' in e && e.failed && <Badge tone="bad">Falló · reintentar</Badge>}
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={CheckCircle2} title="Todo sincronizado" body="No hay cambios en espera. Usa «Simular actividad externa» para generar nuevos." />
      )}
    </Card>
  )
}
