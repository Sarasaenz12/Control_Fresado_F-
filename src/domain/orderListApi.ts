// ===== Lista de órdenes contra el servidor: parámetros de la consulta, paginación y nombres (puro) =====

export type OrderAreaApi = 'LAB' | 'CLINIC'
export type OrderPriorityApi = 'NORMAL' | 'PRIME'
export type PaymentStatusApi = 'PENDING' | 'PARTIAL' | 'PAID'

export const AREA_LABEL: Record<OrderAreaApi, string> = { LAB: 'Laboratorio', CLINIC: 'Clínica' }
export const PRIORITY_LABEL: Record<OrderPriorityApi, string> = { NORMAL: 'Normal', PRIME: 'Prime' }
/** Las mismas palabras que el modo local (`PAY_LABEL`). */
export const PAYMENT_LABEL: Record<PaymentStatusApi, string> = { PENDING: 'Pendiente', PARTIAL: 'Parcialmente pagada', PAID: 'Pagada' }

export const PAGE_SIZE = 50

export interface OrderListQuery {
  /** Número (solo dígitos) o cliente. */
  text: string
  area: OrderAreaApi | ''
  priority: OrderPriorityApi | ''
  /** Solo las que tienen algún procedimiento esperando cotización. */
  pendingQuote: boolean
  /** Página, desde 0. */
  page: number
}

export const EMPTY_ORDER_QUERY: OrderListQuery = { text: '', area: '', priority: '', pendingQuote: false, page: 0 }

/** Parámetros de `GET /api/orders`: el servidor busca el número y el cliente por coincidencia parcial. */
export function orderListParams(q: OrderListQuery) {
  const text = q.text.trim()
  return {
    ...(text && (/^\d+$/.test(text) ? { number: text } : { client: text })),
    ...(q.area && { area: q.area }),
    ...(q.priority && { priority: q.priority }),
    ...(q.pendingQuote && { authorization: 'PENDING_QUOTE' as const }),
    limit: PAGE_SIZE,
    offset: q.page * PAGE_SIZE,
  }
}

/** Qué filas de `total` se ven en la página `page` y si hay más. */
export function pageInfo(total: number, page: number) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  return {
    first: total ? page * PAGE_SIZE + 1 : 0,
    last: Math.min(total, (page + 1) * PAGE_SIZE),
    pages,
    hasPrev: page > 0,
    hasNext: page + 1 < pages,
  }
}

/** Color de la fecha comprometida: vencida, vence hoy o a tiempo. */
export const dueTone = (dueDate: string, today: string): 'bad' | 'warn' | 'none' => (dueDate < today ? 'bad' : dueDate === today ? 'warn' : 'none')
