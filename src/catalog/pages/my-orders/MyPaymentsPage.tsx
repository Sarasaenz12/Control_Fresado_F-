import { useLoad } from '../../components/useLoad'
import { instantDay, METHOD_LABEL, type MyPayments } from '../../domain/myOrders'
import { money } from '../../domain/products'
import { dayLabel } from '../../domain/questions'
import { PATHS, TO_ACCOUNT } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import { OrderFrame } from '../order/OrderFrame'
import { LoadProblem } from './LoadProblem'
import '../../my-orders.css'

/** Lo que VANTIA le anotó, lo que está revisando y lo que debe, de todos sus pedidos. */
export function MyPaymentsPage({ service }: { service: OrdersService }) {
  const { data, error, retry } = useLoad(service.payments)
  if (!data) {
    return (
      <OrderFrame eyebrow="Mis pagos" title={error ? 'No pudimos abrir tus pagos' : 'Buscando tus pagos…'} back={TO_ACCOUNT}>
        <LoadProblem error={error} onRetry={retry} />
      </OrderFrame>
    )
  }
  const { owing, payments, receipts } = data
  return (
    <OrderFrame
      eyebrow="Mis pagos"
      title="Tus pagos"
      lead="VANTIA anota aquí cada pago que recibe. Abre una orden para pagarla o subir el comprobante."
      back={TO_ACCOUNT}
    >
      <Rows title="Lo que debes" empty="No debes nada." rows={owing.map(owingRow)} />
      {receipts.length > 0 && <Rows title="Comprobantes en revisión" rows={receipts.map(receiptRow)} />}
      <Rows title="Lo que has pagado" empty="Todavía no hay pagos anotados." rows={payments.map(paymentRow)} />
    </OrderFrame>
  )
}

interface Row {
  id: string
  orderId: string
  number: string
  detail: string
  amount: string
}

const owingRow = ({ orderId, number, due }: MyPayments['owing'][number]): Row => ({
  id: orderId,
  orderId,
  number,
  detail: due === null ? 'Pagaste una parte. Pregúntale a VANTIA cuánto te falta.' : 'Te falta pagar',
  amount: due === null ? 'Por confirmar' : money(due),
})
const receiptRow = ({ id, orderId, number, sentAt }: MyPayments['receipts'][number]): Row => ({
  id,
  orderId,
  number,
  detail: `Enviado el ${instantDay(sentAt)}`,
  amount: 'Ver orden',
})
const paymentRow = ({ id, orderId, number, paidOn, method, amount }: MyPayments['payments'][number]): Row => ({
  id,
  orderId,
  number,
  detail: `${dayLabel(paidOn)} · ${METHOD_LABEL[method]}`,
  amount: money(amount),
})

function Rows({ title, rows, empty }: { title: string; rows: Row[]; empty?: string }) {
  return (
    <section className="box">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="help">{empty}</p>}
      <ul className="pay-rows" aria-label={title}>
        {rows.map((row) => (
          <li key={row.id}>
            <a href={PATHS.myOrder(row.orderId)}>
              <span>
                <strong>{row.number}</strong> {row.detail}
              </span>
              <b>{row.amount}</b>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
