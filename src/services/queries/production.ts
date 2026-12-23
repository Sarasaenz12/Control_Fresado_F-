// ===== Producción: consultas al servidor (`ProductionController` del backend) =====
// El tablero lo ven Camila y Edgar; mover una tarjeta lo validan las reglas del servidor según el rol (P6).
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { BoardApi, ProductionStateApi, TechnicianApi } from '../../domain/productionBoardApi'
import type { HistoryEntryApi } from '../../domain/productionHistoryApi'

export interface MoveInput {
  orderId: string
  procedureId: string
  state: ProductionStateApi
  /** Obligatorio al reabrir una Entregada (solo Camila); opcional en los demás cambios. */
  reason?: string
}

/** Historial de un día (`DailyHistory` del backend). */
export interface DailyHistoryApi {
  date: string
  userId: string | null
  changes: HistoryEntryApi[]
  byState: Record<ProductionStateApi, { changes: number; pieces: number }>
  reopened: number
}

export type HistoryParams = { date: string; userId?: string }

export const productionKeys = {
  all: ['production'] as const,
  board: () => ['production', 'board'] as const,
  technicians: () => ['production', 'technicians'] as const,
  history: (params: HistoryParams) => ['production', 'history', params] as const,
}

export const fetchBoard = (): Promise<BoardApi> => api.unwrap<BoardApi>(api.client.GET('/api/production/board' as never) as never)

export const moveProcedure = ({ orderId, procedureId, ...body }: MoveInput) =>
  api.unwrap<{ procedureId: string; state: ProductionStateApi }>(
    api.client.PUT(
      '/api/production/orders/{orderId}/procedures/{procedureId}/state' as never,
      { params: { path: { orderId, procedureId } }, body } as never,
    ) as never,
  )

/** Historial de un día (solo Camila). */
export const fetchProductionHistory = (params: HistoryParams): Promise<DailyHistoryApi> =>
  api.unwrap<DailyHistoryApi>(api.client.GET('/api/production/history', { params: { query: params } } as never) as never)

export const useProductionHistoryQuery = (params: HistoryParams) =>
  useQuery({ queryKey: productionKeys.history(params), queryFn: () => fetchProductionHistory(params) })

/** El tablero se refresca solo cada 30 s: Camila y Edgar lo miran a la vez desde equipos distintos. */
export const useBoardQuery = () => useQuery({ queryKey: productionKeys.board(), queryFn: fetchBoard, refetchInterval: 30_000 })

export const fetchTechnicians = (): Promise<TechnicianApi[]> => api.unwrap<TechnicianApi[]>(api.client.GET('/api/production/technicians') as never)

export const assignTechnician = ({ orderId, technicianId }: { orderId: string; technicianId: string }): Promise<void> =>
  api.unwrap<void>(api.client.PUT('/api/production/orders/{orderId}/technician', { params: { path: { orderId } }, body: { technicianId } } as never) as never)

/** Técnicos activos a los que se asigna una orden (Camila y Leidy). */
export const useTechniciansQuery = (enabled = true) => useQuery({ queryKey: productionKeys.technicians(), queryFn: fetchTechnicians, enabled })

/** Refresca el tablero y las órdenes: la ficha también dice quién la hace. */
const refresh = (client: QueryClient) => () =>
  Promise.all([client.invalidateQueries({ queryKey: productionKeys.all }), client.invalidateQueries({ queryKey: ['orders'] })])

export function useAssignTechnician() {
  const client = useQueryClient()
  return useMutation({ mutationFn: assignTechnician, onSettled: refresh(client) })
}

/** Mover una tarjeta; bien o mal, el tablero se vuelve a pedir para mostrar lo que el servidor tiene. */
export function useMoveProcedure() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: moveProcedure,
    // Entregar o devolver cambia la etapa de la orden: también se refrescan las listas de órdenes (`orderKeys`).
    onSettled: refresh(client),
  })
}
