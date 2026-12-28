// ===== Órdenes: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `OrderView` y `OrderListView` del backend.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { fetchOrderAudit } from './audit'
import { productionKeys } from './production'
import type { CreateOrderBody, WorkBody } from '../../domain/manualOrderApi'
import type { OrderAreaApi, OrderPriorityApi, PaymentStatusApi, orderListParams } from '../../domain/orderListApi'
import type { ProductionStateApi } from '../../domain/productionBoardApi'
import type { AuthorizationApi } from '../../domain/orderDetailApi'
import type { QuoteAnswerBody, QuoteStatusApi, QuoteValueBody } from '../../domain/quoteApi'
import type { BalanceApi } from '../../domain/paymentsApi'
import type { DiscountBody, OrderPricingApi, WorkPriceApi } from '../../domain/orderPriceApi'

export interface ProcedureApi {
  id: string
  workType: string
  /** Unidad = pieza fresada. */
  pieces: number
  /** Dientes como los dice la orden; nulo si no los dice. */
  teeth: string | null
  color: string | null
  /** Lo que el cliente respondió en el catálogo y no cabe en dientes ni color; nulo = nada. */
  details?: string | null
  authorization: AuthorizationApi
  price: WorkPriceApi
  /** En qué va su cotización; null = no se cotiza. */
  quote: QuoteStatusApi | null
}

export interface OrderApi {
  id: string
  /** `00026` (antiguas y manuales) o con la letra del tipo de cliente: `D001`, `T001`. */
  number: string
  client: string
  /** Ficha del cliente; nulo = la orden solo trae el nombre. */
  clientId: string | null
  /** Técnico del laboratorio; nulo = sin asignar. Puede ser uno ya desactivado. */
  technicianId: string | null
  area: OrderAreaApi
  priority: OrderPriorityApi
  /** Según sus abonos o, si aún no hay, según el formulario. */
  paymentStatus: PaymentStatusApi
  balance: BalanceApi
  /** Instante de recepción (ISO 8601). */
  receivedAt: string
  /** La envió el cliente desde el catálogo. */
  fromCatalog?: boolean
  /** Fecha comprometida, `AAAA-MM-DD`. */
  dueDate: string
  procedures: ProcedureApi[]
  /** En pesos: trabajos, recargo Prime, descuento y total. */
  pricing: OrderPricingApi
  /** Piezas que cuentan (sin los procedimientos rechazados). */
  countablePieces: number
  pendingQuote: boolean
  /** Qué le falta a la orden («Falta información»); null = nada. Solo avisa. */
  missingInfo: string | null
  /** Cancelación (instante ISO 8601 y motivo); null = no está cancelada. */
  cancellation: { at: string; reason: string } | null
}

export interface OrderList {
  items: OrderApi[]
  total: number
}

export type OrderListParams = ReturnType<typeof orderListParams>

export const orderKeys = {
  all: ['orders'] as const,
  list: (params: OrderListParams, stage?: string) => [...orderKeys.all, 'list', stage ?? 'all', params] as const,
  // Las etapas cuelgan de `list`: todo cambio que refresca las listas también las refresca.
  stageCounts: () => [...orderKeys.all, 'list', 'counts'] as const,
  tracking: (id: string) => [...orderKeys.all, 'list', 'tracking', id] as const,
  detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
  /** Historial de la orden (bitácora): va bajo la orden para que se refresque con cada cambio que se le haga. */
  history: (id: string) => [...orderKeys.all, 'history', id] as const,
}

export const fetchOrders = (params: OrderListParams): Promise<OrderList> =>
  api.unwrap<OrderList>(api.client.GET('/api/orders', { params: { query: params } } as never) as never)

/** Etapa de una orden: pendiente de entregar, por revisar (falta asociar el disco) o cerrada (solo en el historial). */
export type OpenStageApi = 'PENDING' | 'REVIEW'
export type OrderStageApi = OpenStageApi | 'CLOSED'

export interface OrderTrackingApi {
  stage: OrderStageApi
  procedures: { procedureId: string; state: ProductionStateApi; delivered: boolean; withDisc: number }[]
}

export const fetchStageOrders = (stage: OpenStageApi, params: OrderListParams): Promise<OrderList> =>
  api.unwrap<OrderList>(api.client.GET('/api/order-stages/{stage}/orders', { params: { path: { stage }, query: params } } as never) as never)

export const fetchStageCounts = (): Promise<Record<OpenStageApi, number>> =>
  api.unwrap<Record<OpenStageApi, number>>(api.client.GET('/api/order-stages') as never)

export const fetchOrderTracking = (id: string): Promise<OrderTrackingApi> =>
  api.unwrap<OrderTrackingApi>(api.client.GET('/api/order-stages/orders/{id}', { params: { path: { id } } } as never) as never)

/** Cuántas hay por etapa. Se refresca solo: Edgar entrega desde otro equipo. */
export const useStageCountsQuery = () => useQuery({ queryKey: orderKeys.stageCounts(), queryFn: fetchStageCounts, refetchInterval: 30_000 })

export const useOrderTrackingQuery = (id: string) => useQuery({ queryKey: orderKeys.tracking(id), queryFn: () => fetchOrderTracking(id) })

/** Lista paginada; al cambiar de página o filtro se sigue viendo la anterior hasta que llega la nueva. */
export const useOrdersQuery = (params: OrderListParams, stage?: OpenStageApi) =>
  useQuery({
    queryKey: orderKeys.list(params, stage),
    queryFn: () => (stage ? fetchStageOrders(stage, params) : fetchOrders(params)),
    placeholderData: keepPreviousData,
  })

export const fetchOrder = (id: string): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.GET('/api/orders/{id}', { params: { path: { id } } } as never) as never)

export const setProcedureAuthorization = (id: string, procedureId: string, authorization: AuthorizationApi): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.PUT('/api/orders/{id}/procedures/{procedureId}/authorization', {
      params: { path: { id, procedureId } },
      body: { authorization },
    } as never) as never,
  )

export const changeOrderArea = (id: string, area: OrderAreaApi): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.PUT('/api/orders/{id}/area', { params: { path: { id } }, body: { area } } as never) as never)

export const useOrderQuery = (id: string, enabled = true) => useQuery({ queryKey: orderKeys.detail(id), queryFn: () => fetchOrder(id), enabled })

/** Historial de una orden: lo suyo y lo de sus procedimientos, de la bitácora del servidor. */
export const useOrderHistoryQuery = (order: OrderApi) => useQuery({ queryKey: orderKeys.history(order.id), queryFn: () => fetchOrderAudit(order) })

/** Tras un cambio, la ficha toma la orden que devuelve el servidor; las listas y el tablero (área, autorización, avisos) se refrescan. */
function useOrderMutation<V>(mutationFn: (v: V) => Promise<OrderApi>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (order) => {
      client.setQueryData(orderKeys.detail(order.id), order)
      void client.invalidateQueries({ queryKey: [...orderKeys.all, 'list'] })
      void client.invalidateQueries({ queryKey: orderKeys.history(order.id) })
      void client.invalidateQueries({ queryKey: productionKeys.all })
    },
  })
}

/** Autorizar, dejar pendiente de cotización o rechazar un procedimiento (solo Camila; queda en el rastro). */
export const useSetAuthorization = () =>
  useOrderMutation(({ id, procedureId, authorization }: { id: string; procedureId: string; authorization: AuthorizationApi }) =>
    setProcedureAuthorization(id, procedureId, authorization),
  )

export const createOrder = (body: CreateOrderBody): Promise<OrderApi> => api.unwrap<OrderApi>(api.client.POST('/api/orders', { body } as never) as never)

/** Crear una orden a mano (solo Camila): queda en caché como ficha y refresca las listas. */
export const useCreateOrder = () => useOrderMutation(createOrder)

/** Con `procedureId` cambia ese trabajo; sin él agrega uno nuevo. */
export const saveWork = ({ id, procedureId, body }: { id: string; procedureId?: string; body: WorkBody }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    (procedureId
      ? api.client.PUT('/api/orders/{orderId}/procedures/{procedureId}', { params: { path: { orderId: id, procedureId } }, body } as never)
      : api.client.POST('/api/orders/{orderId}/procedures', { params: { path: { orderId: id } }, body } as never)) as never,
  )

export const removeWork = ({ id, procedureId }: { id: string; procedureId: string }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.DELETE('/api/orders/{orderId}/procedures/{procedureId}', { params: { path: { orderId: id, procedureId } } } as never) as never,
  )

/** Agregar o cambiar un trabajo de la orden (queda en el rastro; si se está haciendo, al técnico le sale marcado). */
export const useSaveWork = () => useOrderMutation(saveWork)

/** Quitar un trabajo de la orden. */
export const useRemoveWork = () => useOrderMutation(removeWork)

export const setUnits = ({ id, procedureId, units }: { id: string; procedureId: string; units: number | null }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.PUT('/api/orders/{id}/procedures/{procedureId}/units', { params: { path: { id, procedureId } }, body: { units } } as never) as never,
  )

export const setMissingPrice = ({ id, procedureId, unitPrice }: { id: string; procedureId: string; unitPrice: number }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.PUT('/api/orders/{id}/procedures/{procedureId}/price', { params: { path: { id, procedureId } }, body: { unitPrice } } as never) as never,
  )

interface QuotedWork<B> {
  id: string
  procedureId: string
  body: B
}

export const setQuote = ({ id, procedureId, body }: QuotedWork<QuoteValueBody>): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.PUT('/api/orders/{orderId}/procedures/{procedureId}/quote', { params: { path: { orderId: id, procedureId } }, body } as never) as never,
  )

export const answerQuote = ({ id, procedureId, body }: QuotedWork<QuoteAnswerBody>): Promise<OrderApi> =>
  api.unwrap<OrderApi>(
    api.client.POST('/api/orders/{orderId}/procedures/{procedureId}/quote/answer', { params: { path: { orderId: id, procedureId } }, body } as never) as never,
  )

/** Escribir o corregir el valor de una cotización. */
export const useSetQuote = () => useOrderMutation(setQuote)

/** Anotar la respuesta del cliente, o aprobarla sin preguntarle. */
export const useAnswerQuote = () => useOrderMutation(answerQuote)

export const setDiscount = ({ id, body }: { id: string; body: DiscountBody }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.PUT('/api/orders/{id}/discount', { params: { path: { id } }, body } as never) as never)

export const removeDiscount = ({ id }: { id: string }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.DELETE('/api/orders/{id}/discount', { params: { path: { id } } } as never) as never)

/** Corregir la cantidad que se cobra de un trabajo; `null` vuelve a la que calcula el servidor. */
export const useSetUnits = () => useOrderMutation(setUnits)

/** Poner el precio de un trabajo que no lo tiene; después ya no se cambia por aquí. */
export const useSetMissingPrice = () => useOrderMutation(setMissingPrice)

/** Descuento puntual sobre el total (solo Camila, con motivo). */
export const useSetDiscount = () => useOrderMutation(setDiscount)
export const useRemoveDiscount = () => useOrderMutation(removeDiscount)

export const setOrderClient = ({ id, clientId }: { id: string; clientId: string }): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.PUT('/api/orders/{id}/client', { params: { path: { id } }, body: { clientId } } as never) as never)

/** Unir la orden con la ficha de su cliente, o corregirla. */
export const useSetOrderClient = () => useOrderMutation(setOrderClient)

/** Cambiar el área de la orden (laboratorio ↔ clínica; queda en el rastro). */
export const useChangeArea = () => useOrderMutation(({ id, area }: { id: string; area: OrderAreaApi }) => changeOrderArea(id, area))

export const markMissingInfo = (id: string, note: string): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.PUT('/api/orders/{id}/missing-info', { params: { path: { id } }, body: { note } } as never) as never)

export const clearMissingInfo = (id: string): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.DELETE('/api/orders/{id}/missing-info', { params: { path: { id } } } as never) as never)

export const reopenOrder = (id: string, note: string): Promise<OrderApi> =>
  api.unwrap<OrderApi>(api.client.POST('/api/orders/{id}/reopen', { params: { path: { id } }, body: { note } } as never) as never)

/** La cancelación la hace producción (revisa que nada esté entregado) y no devuelve la orden. */
export const cancelOrder = (orderId: string, reason: string): Promise<unknown> =>
  api.unwrap<unknown>(api.client.POST('/api/production/orders/{orderId}/cancel', { params: { path: { orderId } }, body: { reason } } as never) as never)

/** Marcar o actualizar qué le falta a la orden (solo avisa; queda en el rastro). */
export const useMarkMissingInfo = () => useOrderMutation(({ id, note }: { id: string; note: string }) => markMissingInfo(id, note))

/** Quitar «Falta información» cuando llegó lo que faltaba. */
export const useClearMissingInfo = () => useOrderMutation(({ id }: { id: string }) => clearMissingInfo(id))

/** Reabrir una orden cancelada, con motivo: sus trabajos vuelven al tablero donde estaban. */
export function useReopenOrder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => reopenOrder(id, note),
    onSuccess: (order) => {
      client.setQueryData(orderKeys.detail(order.id), order)
      void client.invalidateQueries({ queryKey: orderKeys.all })
      void client.invalidateQueries({ queryKey: productionKeys.all })
    },
  })
}

/** Cancelar la orden completa, con motivo: se vuelve a leer la ficha y se refrescan listas y tablero. */
export function useCancelOrder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelOrder(id, reason),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: orderKeys.all })
      void client.invalidateQueries({ queryKey: productionKeys.all })
    },
  })
}

/** Lo que trajo la sincronización con la hoja de órdenes (`SyncSummary`). */
export interface SyncResultApi {
  created: number
  updated: number
  unchanged: number
  beforeCutoff: number
  /** Filas que no se pudieron leer: quedan para revisión y se reintentan en la próxima corrida. */
  skipped: { number: string | null; reason: string }[]
}

export const syncOrders = (): Promise<SyncResultApi> => api.unwrap<SyncResultApi>(api.client.POST('/api/orders/sync') as never)

/** Lee la hoja de órdenes (idempotente) y refresca todo lo de órdenes. */
export function useSyncOrders() {
  const client = useQueryClient()
  return useMutation({ mutationFn: syncOrders, onSuccess: () => client.invalidateQueries({ queryKey: orderKeys.all }) })
}
