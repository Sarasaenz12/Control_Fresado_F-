// ===== Historial y auditoría: consultas al servidor (`AuditController` del backend) =====
// El cuerpo de respuesta aún no está en el OpenAPI: el tipo refleja `AuditView` del backend.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { mergeAuditEntries, orderAuditTargets, type AuditFilter } from '../../domain/historyApi'

export interface AuditEntryApi {
  id: string
  occurredAt: string
  actorId: string | null
  /** Nulo = lo hizo el sistema (una sincronización o una tarea), no una persona. */
  actorName: string | null
  action: string
  /** Tipo de registro afectado (`Disc`, `Order`…) y su id. */
  entity: string
  entityId: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
}

export interface AuditPageApi {
  items: AuditEntryApi[]
  total: number
}

export type AuditParams = AuditFilter & { limit: number; offset: number }

export const auditKeys = { list: (params: AuditParams) => ['audit', params] as const }

export const fetchAudit = (params: AuditParams): Promise<AuditPageApi> =>
  api.unwrap<AuditPageApi>(api.client.GET('/api/audit', { params: { query: params } } as never) as never)

/** Al cambiar de página se mantiene la anterior en pantalla hasta que llega la nueva (sin parpadeo). */
export const useAuditQuery = (params: AuditParams, enabled = true) =>
  useQuery({ queryKey: auditKeys.list(params), queryFn: () => fetchAudit(params), placeholderData: keepPreviousData, enabled })

/** La bitácora permite hasta 200 por página: de sobra para lo que le pasa a una orden y a sus procedimientos. */
const ORDER_HISTORY_LIMIT = 200

/** Historial de una orden: lo suyo y lo de sus procedimientos, en una sola línea de tiempo. */
export async function fetchOrderAudit(order: { id: string; procedures: { id: string }[] }): Promise<AuditEntryApi[]> {
  const pages = await Promise.all(orderAuditTargets(order).map((t) => fetchAudit({ ...t, limit: ORDER_HISTORY_LIMIT, offset: 0 })))
  return mergeAuditEntries(pages.map((p) => p.items))
}
