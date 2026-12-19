// ===== Órdenes: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `OrderView` y `OrderListView` del backend.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import type { OrderAreaApi, OrderPriorityApi, PaymentStatusApi, orderListParams } from '../../domain/orderListApi'

export type AuthorizationApi = 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED'

export interface ProcedureApi {
  id: string
  workType: string
  /** Unidad = pieza fresada. */
  pieces: number
  /** Dientes como los dice la orden; nulo si no los dice. */
  teeth: string | null
  color: string | null
  authorization: AuthorizationApi
}

export interface OrderApi {
  id: string
  /** Cinco dígitos: `00026`. */
  number: string
  client: string
  area: OrderAreaApi
  priority: OrderPriorityApi
  /** Informativo; null = no informado. */
  paymentStatus: PaymentStatusApi | null
  /** Instante de recepción (ISO 8601). */
  receivedAt: string
  /** Fecha comprometida, `AAAA-MM-DD`. */
  dueDate: string
  procedures: ProcedureApi[]
  /** Piezas que cuentan (sin los procedimientos rechazados). */
  countablePieces: number
  pendingQuote: boolean
}

export interface OrderList {
  items: OrderApi[]
  total: number
}

export type OrderListParams = ReturnType<typeof orderListParams>

export const orderKeys = {
  all: ['orders'] as const,
  list: (params: OrderListParams) => [...orderKeys.all, 'list', params] as const,
}

export const fetchOrders = (params: OrderListParams): Promise<OrderList> =>
  api.unwrap<OrderList>(api.client.GET('/api/orders', { params: { query: params } } as never) as never)

/** Lista paginada; al cambiar de página o filtro se sigue viendo la anterior hasta que llega la nueva. */
export const useOrdersQuery = (params: OrderListParams) =>
  useQuery({ queryKey: orderKeys.list(params), queryFn: () => fetchOrders(params), placeholderData: keepPreviousData })
