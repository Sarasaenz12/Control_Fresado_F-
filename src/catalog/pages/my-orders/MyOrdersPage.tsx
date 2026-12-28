import { useCallback, useState } from 'react'
import { useLoad } from '../../components/useLoad'
import { useSubmit } from '../../components/useSubmit'
import { debtLabel, instantDay, orderStatus, type MyOrderSummary } from '../../domain/myOrders'
import { dayLabel } from '../../domain/questions'
import { PATHS } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import { OrderFrame } from '../order/OrderFrame'
import { LoadProblem } from './LoadProblem'
import '../../my-orders.css'

const BACK = { href: PATHS.home, label: 'Catálogo' }

/** Todas las órdenes del cliente, las más recientes primero. */
export function MyOrdersPage({ service }: { service: OrdersService }) {
  const { data, error, retry } = useLoad(useCallback(() => service.list(0), [service]))
  const [more, setMore] = useState<MyOrderSummary[]>([])
  const next = useSubmit()
  if (!data) {
    return (
      <OrderFrame eyebrow="Mis pedidos" title={error ? 'No pudimos abrir tus pedidos' : 'Buscando tus pedidos…'} back={BACK}>
        <LoadProblem error={error} onRetry={retry} />
      </OrderFrame>
    )
  }
  const orders = [...data.items, ...more]
  if (orders.length === 0) {
    return (
      <OrderFrame eyebrow="Mis pedidos" title="Todavía no tienes pedidos" lead="Cuando envíes el primero, aquí ves cómo va." back={BACK}>
        <a className="btn" href={PATHS.home}>
          Ver los productos
        </a>
      </OrderFrame>
    )
  }
  return (
    <OrderFrame eyebrow="Mis pedidos" title="Tus pedidos" lead="Abre uno para ver cómo va cada trabajo, tus pagos y tus archivos." back={BACK}>
      <ul className="orders" aria-label="Tus pedidos">
        {orders.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </ul>
      {orders.length < data.total && (
        <button
          type="button"
          className="btn alt more"
          disabled={next.busy}
          onClick={() =>
            void next.run(async () => {
              const { items } = await service.list(orders.length)
              // Si entró un pedido mientras tanto, la lista se corrió: ninguno sale dos veces.
              setMore([...more, ...items.filter((o) => !orders.some((seen) => seen.id === o.id))])
            })
          }
        >
          {next.busy ? 'Un momento…' : 'Ver más pedidos'}
        </button>
      )}
      {next.error && (
        <p className="err" role="alert">
          {next.error}
        </p>
      )}
    </OrderFrame>
  )
}

function OrderRow({ order }: { order: MyOrderSummary }) {
  const attention = [order.missingInfo && !order.cancellation && 'Falta información', order.hasQuoteToAnswer && 'Tienes una cotización por responder']
  return (
    <li>
      <a className="box order-row" href={PATHS.myOrder(order.id)} data-state={order.cancellation ? 'CANCELLED' : order.state}>
        <h2>{order.number}</h2>
        <span className="state">{orderStatus(order)}</span>
        <span className="who">{order.patientName ?? 'Sin paciente escrito'}</span>
        <span className="owed">{debtLabel(order)}</span>
        <span className="when">
          Pedida el {instantDay(order.receivedAt)}
          {!order.cancellation && order.state !== 'DELIVERED' && ` · entrega estimada ${dayLabel(order.dueDate)}`}
        </span>
        {attention.filter(Boolean).map((text) => (
          <strong key={String(text)} className="attention">
            {text}
          </strong>
        ))}
      </a>
    </li>
  )
}
