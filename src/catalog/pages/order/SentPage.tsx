import { Notice } from '../../components/fields'
import { ChangeSomething, Transfer, useContact } from '../../components/Transfer'
import { money } from '../../domain/products'
import { dayLabel } from '../../domain/questions'
import { PATHS } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import { useSession } from '../../session/SessionProvider'
import { OrderFrame } from './OrderFrame'
import type { Sent } from './useSendOrder'

interface SentPageProps {
  sent: Sent
  service: OrdersService
  /** Qué se está subiendo; nulo = nada. */
  progress: string | null
  onRetryFiles: () => void
}

/** El pedido ya es una orden: su número, cómo pagarla y a quién escribirle. */
export function SentPage({ sent, service, progress, onRetryFiles }: SentPageProps) {
  const { order, paymentMethod, failed } = sent
  const { profile } = useSession()
  const { contact, reach } = useContact(service)
  return (
    <OrderFrame
      eyebrow="Pedido enviado"
      title={`Tu orden es la ${order.number}`}
      lead={`La recibimos. Entrega estimada: ${dayLabel(order.dueDate)}. Te enviamos este resumen a ${profile?.email ?? 'tu correo'}.`}
      back={{ href: PATHS.home, label: 'Catálogo' }}
    >
      {failed.length > 0 && (
        <Notice tone="bad">
          <p>Tu orden entró, pero estos archivos no alcanzaron a subir. Súbelos antes de cerrar esta página:</p>
          <ul className="bullets">
            {failed.map(({ id, file }) => (
              <li key={id}>{file.name}</li>
            ))}
          </ul>
          <button type="button" className="btn" disabled={progress !== null} onClick={onRetryFiles}>
            {progress ?? 'Subirlos otra vez'}
          </button>
        </Notice>
      )}
      {order.nextSteps.length > 0 && (
        <section className="box" aria-labelledby="next">
          <h2 id="next">Qué sigue</h2>
          <ul className="bullets">
            {order.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </section>
      )}
      <div className="box total">
        <span>Total</span>
        <strong>{order.total === 0 && order.mayChange ? 'A cotizar' : money(order.total)}</strong>
        {order.mayChange && <p className="help">Falta sumar lo que está «A cotizar»: VANTIA te confirma ese valor.</p>}
      </div>
      <section className="box pay">
        <h2>{paymentMethod === 'CASH' ? 'Pagas en efectivo' : 'Paga por transferencia'}</h2>
        {paymentMethod === 'CASH' ? (
          <p>En la oficina de VANTIA{contact?.address && `: ${contact.address}`}.</p>
        ) : (
          contact && <Transfer contact={contact} qrUrl={service.transferQrUrl} number={order.number} receipt="Después sube el comprobante en «Mis pedidos»." />
        )}
      </section>
      <ChangeSomething reach={reach} />
      <div className="bottom">
        <a className="btn" href={PATHS.myOrder(order.id)}>
          Ver cómo va mi pedido
        </a>
      </div>
    </OrderFrame>
  )
}
