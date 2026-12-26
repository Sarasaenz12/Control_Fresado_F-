// ===== Registrar un reproceso sin estar en la orden: primero se busca la orden =====
import { useState } from 'react'
import { Button, Modal, SearchInput } from '../ui'
import { QueryState } from '../QueryState'
import { ReprocessModal } from '../orders-api'
import { EMPTY_ORDER_QUERY, orderListParams } from '../../domain/orderListApi'
import { useOrdersQuery, type OrderApi } from '../../services/queries/orders'
import { useVerificationsQuery } from '../../services/queries/verification'

const SHOWN = 6

export function NewReprocessModal({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('')
  const [order, setOrder] = useState<OrderApi | null>(null)
  const query = useOrdersQuery(orderListParams({ ...EMPTY_ORDER_QUERY, text }))
  if (order) return <OrderReprocess order={order} onBack={() => setOrder(null)} onClose={onClose} />
  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar reproceso"
      subtitle="¿De qué orden es la pieza que se volvió a fresar?"
      footer={<Button onClick={onClose}>Cancelar</Button>}
    >
      <SearchInput value={text} onChange={setText} placeholder="N.º de orden o cliente…" />
      <div className="mt-3">
        <QueryState query={query} isEmpty={(r) => !r.items.length} loadingLabel="Buscando órdenes…" emptyTitle="Ninguna orden coincide">
          {(r) => (
            <ul aria-label="Órdenes" className="divide-y divide-line rounded-xl border border-line">
              {r.items.slice(0, SHOWN).map((o) => (
                <li key={o.id}>
                  <button type="button" className="w-full px-4 py-2.5 text-left text-sm hover:bg-canvas" onClick={() => setOrder(o)}>
                    <b className="text-brand">{o.number}</b> · {o.client}
                    <span className="block text-xs text-ink-3">{o.procedures.map((p) => p.workType).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
    </Modal>
  )
}

/** Solo se repite un fresado que ya se verificó: si la orden no tiene ninguno, lo dice. */
function OrderReprocess({ order, onBack, onClose }: { order: OrderApi; onBack: () => void; onClose: () => void }) {
  const verifications = useVerificationsQuery(order.id)
  if (verifications.data?.some((v) => v.revertedAt === null)) return <ReprocessModal orderId={order.id} onClose={onClose} />
  return (
    <Modal open onClose={onClose} title={`Orden ${order.number}`} footer={<Button onClick={onBack}>Elegir otra orden</Button>}>
      <QueryState query={verifications} isEmpty={() => false} loadingLabel="Cargando los fresados…">
        {() => (
          <p className="text-sm text-ink-2">Esta orden aún no tiene fresados verificados. Verifica primero el original y después registra el reproceso.</p>
        )}
      </QueryState>
    </Modal>
  )
}
