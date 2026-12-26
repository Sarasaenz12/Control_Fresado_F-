// ===== Historial de una orden =====
import { Card } from '../ui'
import { QueryState } from '../QueryState'
import { AuditEntry } from '../history-api'
import { useOrderHistoryQuery, type OrderApi } from '../../services/queries/orders'

/** Historial de la orden (P9d: el cambio de área queda con antes, después, quién y cuándo), de lo más reciente a lo más antiguo. */
export function OrderHistory({ o }: { o: OrderApi }) {
  const query = useOrderHistoryQuery(o)
  return (
    <div role="region" aria-label="Historial de la orden">
      <Card title="Historial de la orden" subtitle="Creación, área, pago, precio, autorización y estado de producción. No se edita ni se borra." pad={false}>
        <QueryState query={query} isEmpty={(h) => !h.length} loadingLabel="Cargando historial…" emptyTitle="Sin movimientos registrados">
          {(h) => (
            <ul>
              {h.map((e) => (
                <AuditEntry key={e.id} e={e} />
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
    </div>
  )
}
