import { useIsAdmin } from '../auth/role'
import { cx } from '../components/ui'
import { buildAlerts } from '../domain/alertsApi'
import { discrepancyOrders } from '../domain/homeApi'
import { today } from '../domain/labels'
import { lateOrders, unassignedOrders } from '../domain/productionBoardApi'
import { useStockQuery } from '../services/queries/inventory'
import { usePendingDocumentsQuery } from '../services/queries/orderDocuments'
import { useStageCountsQuery } from '../services/queries/orders'
import { useBoardQuery } from '../services/queries/production'
import { useDiscrepanciesQuery } from '../services/queries/verification'
import { BellPopover } from './BellPopover'

/** Avisos reales: atrasadas, discrepancias, por revisar, PDF sin asociar y discos por reponer. Cada uno lleva a resolverlo. */
export function AlertsBellFromApi() {
  // Leidy recibe las atrasadas y las que están sin asignar; lo demás lo resuelve Camila.
  const isAdmin = useIsAdmin()
  const board = useBoardQuery()
  const stages = useStageCountsQuery()
  const discrepancies = useDiscrepanciesQuery(isAdmin)
  const documents = usePendingDocumentsQuery(isAdmin)
  const stock = useStockQuery({}, isAdmin)
  const sources = [board, stages, discrepancies, documents, stock]
  const alerts = buildAlerts({
    late: board.data ? lateOrders(board.data, today()) : [],
    unassigned: board.data ? unassignedOrders(board.data) : 0,
    review: (isAdmin && stages.data?.REVIEW) || 0,
    discrepancies: discrepancyOrders(discrepancies.data ?? []),
    documents: documents.data?.length ?? 0,
    restock: (stock.data ?? []).filter((r) => r.lowStock),
  })
  const failed = sources.some((q) => q.isError)
  const loading = sources.some((q) => q.isLoading)
  return (
    <BellPopover count={alerts.length} urgent={alerts.some((a) => a.urgent)} label="Avisos">
      {(close) => (
        <>
          <p className="px-3 py-2 text-sm font-semibold">Avisos</p>
          {alerts.length > 0 && (
            <ul className="max-h-96 overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.key}>
                  <a href={'#' + a.href} onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas">
                    <span className={cx('h-2 w-2 shrink-0 rounded-full', a.urgent ? 'bg-bad' : 'bg-warn')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{a.title}</span>
                      <span className="block truncate text-xs text-ink-3">{a.detail}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {/* Un fallo no se calla: «nada pendiente» solo se dice si todo respondió. */}
          {failed ? (
            <p className="px-3 py-2 text-xs text-bad">No se pudieron cargar todos los avisos.</p>
          ) : loading ? (
            <p className="px-3 py-2 text-xs text-ink-3">Cargando avisos…</p>
          ) : (
            !alerts.length && <p className="px-3 pb-3 text-sm text-ink-2">Nada pendiente por ahora.</p>
          )}
        </>
      )}
    </BellPopover>
  )
}
