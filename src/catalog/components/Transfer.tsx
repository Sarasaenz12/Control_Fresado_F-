import { useEffect, useState } from 'react'
import type { Contact, OrdersService } from '../services/ordersService'

/** Cómo hablar con VANTIA. Nulo mientras llega o sin conexión: los mismos datos van en el correo del pedido. */
export function useContact(service: OrdersService) {
  const [contact, setContact] = useState<Contact | null>(null)
  useEffect(() => {
    service.contact().then(setContact, () => undefined)
  }, [service])
  return { contact, reach: [contact?.phone, contact?.email].filter(Boolean).join(' · ') }
}

/** A dónde transferir: la llave y el código QR que puso Camila. */
export function Transfer({ contact, qrUrl, number, reach }: { contact: Contact; qrUrl: string; number: string; reach: string }) {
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

/** Lo enviado no se cambia en la página: lo hace VANTIA. */
export function ChangeSomething({ reach }: { reach: string }) {
  return (
    <section className="box">
      <h2>¿Necesitas cambiar o cancelar algo?</h2>
      <p>Escríbele a VANTIA{reach && `: ${reach}`}. Dile el número de tu orden.</p>
    </section>
  )
}
