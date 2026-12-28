// ===== Los pedidos del cliente contra el servidor =====
import type { Api } from '../../services/api/client'
import type { OrderBody } from '../domain/sendOrder'

export interface SentOrder {
  id: string
  number: string
  /** `AAAA-MM-DD`. */
  dueDate: string
  /** Pesos, con el recargo Prime. */
  total: number
  mayChange: boolean
}

/** Cómo hablar con VANTIA y a dónde transferirle. Lo escribe Camila; nulo = todavía no. */
export interface Contact {
  phone: string | null
  email: string | null
  address: string | null
  transferKey: string | null
  hasTransferQr: boolean
}

export const createOrdersService = ({ client, unwrap, upload }: Api, apiUrl: string) => ({
  /** Repetirlo con la misma clave devuelve la misma orden. */
  send: (body: OrderBody) => unwrap<SentOrder>(client.POST('/api/portal/orders', { body } as never) as never),
  addFile(orderId: string, file: File, onProgress: (percent: number) => void) {
    const form = new FormData()
    form.append('file', file)
    return upload<void>('POST', `/api/portal/orders/${orderId}/files`, form, onProgress)
  },
  contact: () => unwrap<Contact>(client.GET('/api/portal/me/contact') as never),
  transferQrUrl: `${apiUrl}/api/portal/transfer-qr`,
})

export type OrdersService = ReturnType<typeof createOrdersService>
