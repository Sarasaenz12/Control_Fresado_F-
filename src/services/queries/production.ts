// ===== Producción: consultas al servidor (`ProductionController` del backend) =====
// El tablero lo ven Camila y Edgar; mover una tarjeta lo validan las reglas del servidor según el rol (P6).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { BoardApi, ProductionStateApi } from '../../domain/productionBoardApi'

export interface MoveInput {
  orderId: string
  procedureId: string
  state: ProductionStateApi
  /** Obligatorio al reabrir una Entregada (solo Camila); opcional en los demás cambios. */
  reason?: string
}

export const productionKeys = { all: ['production'] as const, board: () => ['production', 'board'] as const }

export const fetchBoard = (): Promise<BoardApi> => api.unwrap<BoardApi>(api.client.GET('/api/production/board' as never) as never)

export const moveProcedure = ({ orderId, procedureId, ...body }: MoveInput) =>
  api.unwrap<{ procedureId: string; state: ProductionStateApi }>(
    api.client.PUT(
      '/api/production/orders/{orderId}/procedures/{procedureId}/state' as never,
      { params: { path: { orderId, procedureId } }, body } as never,
    ) as never,
  )

/** El tablero se refresca solo cada 30 s: Camila y Edgar lo miran a la vez desde equipos distintos. */
export const useBoardQuery = () => useQuery({ queryKey: productionKeys.board(), queryFn: fetchBoard, refetchInterval: 30_000 })

/** Mover una tarjeta; bien o mal, el tablero se vuelve a pedir para mostrar lo que el servidor tiene. */
export function useMoveProcedure() {
  const client = useQueryClient()
  return useMutation({ mutationFn: moveProcedure, onSettled: () => client.invalidateQueries({ queryKey: productionKeys.all }) })
}
