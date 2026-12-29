// ===== El comprobante de un pago: cuál se acepta y qué decir de cada uno (puro) =====
import { fileSize } from './caseFiles'
import { instantDay, type MyOrder } from './myOrders'

export const RECEIPT_ACCEPT = 'application/pdf,image/png,image/jpeg'
const EXTENSION = /\.(pdf|png|jpe?g)$/i
/** El mismo límite del servidor. */
const MAX_BYTES = 5 * 1024 * 1024

/** Por qué no se puede subir; nulo = sirve. */
export function receiptProblem(file: { name: string; size: number }): string | null {
  if (!EXTENSION.test(file.name)) return `«${file.name}» no se puede subir: aceptamos PDF o foto en PNG o JPG.`
  if (file.size === 0) return `«${file.name}» está vacío.`
  return file.size > MAX_BYTES ? `«${file.name}» pesa ${fileSize(file.size)}; el máximo es 5 MB.` : null
}

/** ¿Le sirve subir uno? Ni cancelada ni con todo pagado. */
export const canSendReceipt = ({ cancellation, paymentStatus }: Pick<MyOrder, 'cancellation' | 'paymentStatus'>) => !cancellation && paymentStatus !== 'PAID'

export const receiptStatus = ({ sentAt, rejection }: MyOrder['receipts'][number]) =>
  rejection ? `No lo pudimos usar: ${rejection}` : `Enviado el ${instantDay(sentAt)}. VANTIA lo está revisando.`
