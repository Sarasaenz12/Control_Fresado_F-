import { useCallback, type ReactNode } from 'react'
import { ChangeSomething, Transfer, useContact } from '../../components/Transfer'
import { Notice } from '../../components/fields'
import { useLoad } from '../../components/useLoad'
import { instantDay, METHOD_LABEL, ORDER_STATES, orderStatus, STATE_LABEL, workPrice, workStatus, type MyOrder, type MyWork } from '../../domain/myOrders'
import { money } from '../../domain/products'
import { dayLabel } from '../../domain/questions'
import { PATHS } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import { OrderFrame } from '../order/OrderFrame'
import { InvoiceBox } from './InvoiceBox'
import { LoadProblem } from './LoadProblem'
import { OrderFiles } from './OrderFiles'
import { QuoteAnswer } from './QuoteAnswer'
import { ReceiptBox } from './ReceiptBox'
import '../../my-orders.css'

const BACK = { href: PATHS.myOrders, label: 'Mis pedidos' }

/** Un pedido por dentro: en qué va, qué falta, cuánto debe, sus archivos y su factura. */
export function MyOrderPage({ orderId, service }: { orderId: string; service: OrdersService }) {
  const { data: order, error, retry } = useLoad(useCallback(() => service.get(orderId), [service, orderId]))
  const { contact, reach } = useContact(service)
  if (!order) {
    return (
      <OrderFrame eyebrow="Mis pedidos" title={error ? 'No pudimos abrir este pedido' : 'Abriendo tu pedido…'} back={BACK}>
        <LoadProblem error={error} onRetry={retry} />
      </OrderFrame>
    )
  }
  const { cancellation, missingInfo } = order
  const owes = order.due !== null && order.due > 0
  return (
    <OrderFrame
      eyebrow="Mis pedidos"
      title={`Orden ${order.number}`}
      lead={[
        order.patient?.name,
        `Pedida el ${instantDay(order.receivedAt)}`,
        !cancellation && order.state !== 'DELIVERED' && `Entrega estimada ${dayLabel(order.dueDate)}`,
        order.priority === 'PRIME' && 'Prime',
      ]
        .filter(Boolean)
        .join(' · ')}
      back={BACK}
    >
      {cancellation ? (
        <Notice tone="bad">
          <p>
            <strong>Esta orden se canceló.</strong> {cancellation.reason}
          </p>
        </Notice>
      ) : (
        <Progress order={order} />
      )}
      {missingInfo && !cancellation && (
        <Notice tone="info">
          <p>
            <strong>Nos falta información:</strong> {missingInfo}
          </p>
        </Notice>
      )}
      <section aria-labelledby="works">
        <h2 id="works" className="section">
          Trabajos
        </h2>
        <ul className="works">
          {order.works.map((work) => (
            <Work key={work.id} work={work} cancelled={cancellation !== null}>
              {work.quote && !cancellation && <QuoteAnswer orderId={order.id} work={{ ...work, quote: work.quote }} service={service} onChange={retry} />}
            </Work>
          ))}
        </ul>
      </section>
      <Money order={order} />
      {owes && contact && (
        <section className="box pay">
          <h2>Paga por transferencia</h2>
          <Transfer contact={contact} qrUrl={service.transferQrUrl} number={order.number} receipt="Después sube aquí abajo el comprobante." />
        </section>
      )}
      <ReceiptBox order={order} service={service} onChange={retry} />
      <OrderFiles order={order} service={service} onChange={retry} />
      <InvoiceBox order={order} service={service} />
      {order.observations && (
        <section className="box">
          <h2>Tus observaciones</h2>
          <p className="written">{order.observations}</p>
        </section>
      )}
      <ChangeSomething reach={reach} />
    </OrderFrame>
  )
}

/** Los cuatro pasos de la orden, con el de hoy marcado. */
function Progress({ order }: { order: MyOrder }) {
  if (!order.state) return <Notice tone="bad">{orderStatus(order)}: ningún trabajo de esta orden quedó aprobado.</Notice>
  const now = ORDER_STATES.indexOf(order.state)
  return (
    <ol className="track" aria-label="En qué va tu orden">
      {ORDER_STATES.map((state, i) => (
        <li key={state} data-done={i <= now || undefined} aria-current={i === now ? 'step' : undefined}>
          {STATE_LABEL[state]}
        </li>
      ))}
    </ol>
  )
}

function Work({ work, cancelled, children }: { work: MyWork; cancelled: boolean; children: ReactNode }) {
  const facts = [work.teeth ? `Dientes ${work.teeth}` : `${work.pieces} ${work.pieces === 1 ? 'pieza' : 'piezas'}`, work.color, work.details]
  return (
    <li className="box work" data-state={work.rejected ? 'CANCELLED' : work.state}>
      <h3>{work.workType}</h3>
      {!cancelled && <span className="state">{workStatus(work)}</span>}
      <p>{facts.filter(Boolean).join(' · ')}</p>
      <p className="price">{workPrice(work)}</p>
      {children}
    </li>
  )
}

function Money({ order }: { order: MyOrder }) {
  const { subtotal, prime, discount, total, totalIsFinal, payments, due, toReturn, cancellation, paymentStatus } = order
  const unknown = total === 0 && !totalIsFinal
  return (
    <section className="box" aria-labelledby="money">
      <h2 id="money">Precio y pagos</h2>
      <ul className="sums">
        {(prime > 0 || discount > 0) && <Sum label="Trabajos" value={money(subtotal)} />}
        {prime > 0 && <Sum label="Recargo Prime (30 %)" value={money(prime)} />}
        {discount > 0 && <Sum label="Descuento" value={`− ${money(discount)}`} />}
        <Sum label="Total" value={unknown ? 'Por confirmar' : money(total)} strong />
        {payments.map((p) => (
          <Sum key={p.id} label={`Pago del ${dayLabel(p.paidOn)} · ${METHOD_LABEL[p.method]}`} value={`− ${money(p.amount)}`} />
        ))}
        {!cancellation && due !== null && due > 0 && <Sum label="Te falta pagar" value={money(due)} strong />}
        {!cancellation && paymentStatus === 'PAID' && toReturn === 0 && <Sum label="Pagado" value="No debes nada" strong />}
        {toReturn > 0 && <Sum label={cancellation ? 'VANTIA te devuelve' : 'Saldo a tu favor'} value={money(toReturn)} strong />}
      </ul>
      {!cancellation && due === null && <p className="help">Pagaste una parte. Pregúntale a VANTIA cuánto te falta.</p>}
      {!cancellation && !totalIsFinal && <p className="help">Hay trabajos sin precio: el total puede subir cuando VANTIA te lo confirme.</p>}
    </section>
  )
}

function Sum({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <li className={strong ? 'strong' : undefined}>
      <span>{label}</span>
      <span>{value}</span>
    </li>
  )
}
