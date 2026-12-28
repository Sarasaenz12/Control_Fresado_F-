import { useEffect, useState } from 'react'
import { toApiError } from '../../../services/api/errors'
import type { CaseFile } from '../../cart/cartStorage'
import { useCart } from '../../cart/CartProvider'
import type { OrderLine } from '../../domain/cart'
import type { PaymentMethod } from '../../domain/details'
import type { CatalogProduct } from '../../domain/products'
import { orderBody } from '../../domain/sendOrder'
import { PATHS, replaceRoute } from '../../router'
import type { OrdersService, SentOrder } from '../../services/ordersService'

export interface Sent {
  order: SentOrder
  paymentMethod: PaymentMethod
  /** Los archivos que no alcanzaron a subir: la orden ya entró sin ellos. */
  failed: CaseFile[]
}

/** Sus productos ya no son los que vio: hay que volver a leerlos. */
const STALE = ['PRICES_CHANGED', 'PRODUCT_NOT_OFFERED']

/** Envía la orden y después sus archivos, uno a uno. `onStale`: vuelve a leer los productos. */
export function useSendOrder(service: OrdersService, onStale: () => void) {
  const { cart, files, removeFile, keyToSend, empty } = useCart()
  /** Qué se está haciendo; nulo = nada. */
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)
  const busy = progress !== null

  useEffect(() => {
    if (!busy) return
    // Cerrar la página a la mitad dejaría la orden sin sus archivos: el navegador pregunta antes.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  async function upload(orderId: string, pending: CaseFile[], onDone?: (id: string) => void) {
    const failed: CaseFile[] = []
    for (const [i, item] of pending.entries()) {
      const label = `Subiendo ${pending.length === 1 ? 'tu archivo' : `archivo ${i + 1} de ${pending.length}`}`
      setProgress(`${label}…`)
      try {
        await service.addFile(orderId, item.file, (percent) => setProgress(`${label}: ${percent} %`))
        onDone?.(item.id)
      } catch {
        failed.push(item)
      }
    }
    return failed
  }

  async function send(lines: OrderLine[], products: CatalogProduct[]) {
    setError(null)
    setProgress('Enviando tu pedido…')
    try {
      const names = files.map(({ file }) => file.name)
      const body = orderBody(cart, lines, products, names, keyToSend())
      const order = await service.send(body)
      // Cada archivo que sube sale del aparato: si la página se cierra, al reenviar solo van los que faltan.
      const failed = await upload(order.id, files, removeFile)
      setSent({ order, paymentMethod: body.paymentMethod, failed })
      empty()
      replaceRoute(PATHS.sent)
    } catch (cause) {
      const { code, message } = toApiError(cause)
      setError(message)
      if (STALE.includes(code)) onStale()
    } finally {
      setProgress(null)
    }
  }

  async function retryFiles() {
    if (!sent) return
    const failed = await upload(sent.order.id, sent.failed)
    setSent({ ...sent, failed })
    setProgress(null)
  }

  return { progress, error, sent, send, retryFiles }
}
