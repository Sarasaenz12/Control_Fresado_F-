// ===== Movimientos del inventario (ingresos, entregas y devoluciones), leídos del servidor =====
import { ArrowDownToLine, ArrowUpFromLine, Undo2 } from 'lucide-react'
import type { Filters } from '../../models/types'
import { Badge, DataTable } from '../ui'
import { QueryState } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { MOVEMENT_LABEL, movementsPeriod, newestFirst, type MovementType } from '../../domain/movementsView'
import { useMovementsQuery } from '../../services/queries/inventory'

const TONE: Record<MovementType, 'ok' | 'brand' | 'mute'> = { INTAKE: 'ok', DELIVERY: 'brand', RETURN: 'mute' }
const ICON = { INTAKE: ArrowDownToLine, DELIVERY: ArrowUpFromLine, RETURN: Undo2 }

/** Un movimiento por fila del periodo elegido, el más reciente primero. */
export function MovementsFromApi({ f }: { f: Filters }) {
  const query = useMovementsQuery(movementsPeriod(f, today()))
  return (
    <QueryState
      query={query}
      isEmpty={(r) => !r.items.length}
      loadingLabel="Cargando movimientos…"
      emptyTitle="Sin movimientos en el periodo"
      emptyBody="Amplía el periodo o registra un ingreso, una entrega o una devolución."
    >
      {(r) => (
        <div>
          <p className="px-4 py-2 text-xs text-ink-3">
            {r.total} movimiento(s) · {r.byType.INTAKE} disco(s) ingresados · {r.byType.DELIVERY} entregados · {r.byType.RETURN} devueltos
          </p>
          <DataTable
            rows={newestFirst(r.items)}
            rowKey={(m) => `${m.date}-${m.type}-${m.discNumber ?? ''}-${m.reference}-${m.detail}`}
            columns={[
              { key: 'f', label: 'Fecha', render: (m) => fdate(m.date) },
              { key: 't', label: 'Tipo', render: (m) => <Badge tone={TONE[m.type]}>{MOVEMENT_LABEL[m.type]}</Badge> },
              { key: 'd', label: 'Disco', render: (m) => <b>{m.discNumber ?? '—'}</b> },
              { key: 'r', label: 'Referencia', render: (m) => m.reference },
              { key: 'q', label: 'Cantidad', align: 'right', render: (m) => m.quantity },
              { key: 'x', label: 'Detalle', render: (m) => m.detail },
            ]}
            mobileCard={(m) => {
              const Icon = ICON[m.type]
              return (
                <div className="flex items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0 text-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {MOVEMENT_LABEL[m.type]} {m.discNumber ?? `× ${m.quantity}`}
                    </p>
                    <p className="text-xs text-ink-3">
                      {fdate(m.date)} · {m.reference} · {m.detail}
                    </p>
                  </div>
                </div>
              )
            }}
          />
        </div>
      )}
    </QueryState>
  )
}
