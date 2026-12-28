import { useEffect, useState } from 'react'
import { Notice } from '../../components/fields'
import { money } from '../../domain/products'
import { dayLabel } from '../../domain/questions'
import { PATHS } from '../../router'
import type { Contact, OrdersService } from '../../services/ordersService'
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
  const [contact, setContact] = useState<Contact | null>(null)
  useEffect(() => {
    // Sin conexión, los mismos datos le llegan al correo.
    service.contact().then(setContact, () => undefined)
  }, [service])
  const reach = [contact?.phone, contact?.email].filter(Boolean).join(' · ')
  return (
    <OrderFrame
      eyebrow="Pedido enviado"
      title={`Tu orden es la ${order.number}`}
      lead={`La recibimos. Entrega estimada: ${dayLabel(order.dueDate)}. Te enviamos este resumen a ${profile?.email ?? 'tu correo'}.`}
      back={{ href: PATHS.home, label: 'Catálogo' }}
    >
      {failed.length > 0 && (
        <Notice tone="bad">
          <p>Tu orden entró, pero estos archivos no alcanzaron a subir:</p>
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
          contact && <Transfer contact={contact} qrUrl={service.transferQrUrl} number={order.number} reach={reach} />
        )}
      </section>
      <section className="box">
        <h2>¿Necesitas cambiar o cancelar algo?</h2>
        <p>Escríbele a VANTIA{reach && `: ${reach}`}. Dile el número de tu orden.</p>
      </section>
      <div className="bottom">
        <a className="btn" href={PATHS.home}>
          Volver al catálogo
        </a>
      </div>
    </OrderFrame>
  )
}

function Transfer({ contact, qrUrl, number, reach }: { contact: Contact; qrUrl: string; number: string; reach: string }) {
  if (!contact.transferKey && !contact.hasTransferQr) return <p>VANTIA te confirma a dónde transferir.</p>
  return (
    <>
      {contact.transferKey && (
        <p>
          Transfiere a: <strong className="key">{contact.transferKey}</strong>
        </p>
      )}
      {contact.hasTransferQr && <img className="qr" src={qrUrl} alt="Código QR para transferir a VANTIA" />}
      <p className="help">
        Pon el número de tu orden, {number}, y envía el comprobante{reach ? ` a ${reach}` : ' a VANTIA'}.
      </p>
    </>
  )
}
