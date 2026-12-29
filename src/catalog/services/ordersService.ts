// ===== Los pedidos del cliente contra el servidor =====
import type { Api } from '../../services/api/client'
import type { MyOrder, MyOrderSummary, MyPayments } from '../domain/myOrders'
import type { OrderBody } from '../domain/sendOrder'

export interface SentOrder {
  id: string
  number: string
  /** `AAAA-MM-DD`. */
  dueDate: string
  /** Pesos, con el recargo Prime. */
  total: number
  mayChange: boolean
  /** Qué debe hacer o esperar ahora. */
  nextSteps: string[]
}

/** Cómo hablar con VANTIA y a dónde transferirle. Lo escribe Camila; nulo = todavía no. */
export interface Contact {
  phone: string | null
  email: string | null
  address: string | null
  transferKey: string | null
  hasTransferQr: boolean
}

export type QuoteAnswer = 'ACCEPTED' | 'REJECTED'

export const createOrdersService = ({ client, unwrap, upload }: Api, apiUrl: string) => ({
  /** Repetirlo con la misma clave devuelve la misma orden. */
  send: (body: OrderBody) => unwrap<SentOrder>(client.POST('/api/portal/orders', { body } as never) as never),
  addFile(orderId: string, file: File, onProgress: (percent: number) => void) {
    const form = new FormData()
    form.append('file', file)
    return upload<void>('POST', `/api/portal/orders/${orderId}/files`, form, onProgress)
  },
  /** Sus pedidos, los más recientes primero, saltando los que ya se ven. */
  list: (offset: number) =>
    unwrap<{ items: MyOrderSummary[]; total: number }>(client.GET('/api/portal/me/orders', { params: { query: { offset } } } as never) as never),
  get: (orderId: string) => unwrap<MyOrder>(client.GET('/api/portal/me/orders/{orderId}', { params: { path: { orderId } } } as never) as never),
  payments: () => unwrap<MyPayments>(client.GET('/api/portal/me/payments') as never),
  sendReceipt(orderId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return upload<void>('POST', `/api/portal/me/orders/${orderId}/receipts`, form)
  },
  /** `amount`: el valor que vio; si VANTIA lo cambió, no se responde. */
  answerQuote: (orderId: string, workId: string, body: { answer: QuoteAnswer; amount: number }) =>
    unwrap<void>(client.POST('/api/portal/me/orders/{orderId}/works/{workId}/quote', { params: { path: { orderId, workId } }, body } as never) as never),
  /** El PDF de la última factura. */
  invoice: (orderId: string) =>
    unwrap<Blob>(client.GET('/api/portal/me/orders/{orderId}/invoice', { params: { path: { orderId } }, parseAs: 'blob' } as never) as never),
  contact: () => unwrap<Contact>(client.GET('/api/portal/me/contact') as never),
  transferQrUrl: `${apiUrl}/api/portal/transfer-qr`,
})

export type OrdersService = ReturnType<typeof createOrdersService>
