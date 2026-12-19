// ===== Discos y usuarios: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `DiscView`, `DeliveryView` y `UserView` del backend.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { DiscSeries } from '../../domain/deliveryDraft'
import type { ReturnOutcome } from '../../domain/returnDraft'
import { inventoryKeys } from './inventory'

export type DiscStatusApi = 'AVAILABLE' | 'IN_USE' | 'RETIRED' | 'DELETED'

export interface DiscApi {
  id: string
  /** `#228`, `PM10`, `J01`; null mientras no se asigna. */
  number: string | null
  status: DiscStatusApi
  historicalCode: string | null
  referenceId: string
  /** Medida corta de la referencia: `98×18 A2`. */
  reference: string
}

export interface DiscFilter {
  status?: DiscStatusApi
  referenceId?: string
}

export interface NumberSuggestion {
  series: DiscSeries
  sequence: number
  number: string
}

export interface DeliveryResult {
  discId: string
  number: string
  status: DiscStatusApi
  recipient: string
  deliveredAt: string
}

/** Un periodo de uso del disco (`DiscUseView`). */
export interface DiscUseApi {
  deliveredAt: string
  recipient: string
  deliveredBy: string
  /** Día de la devolución; null mientras sigue en uso. */
  endedOn: string | null
  outcome: ReturnOutcome | null
  returnedBy: string | null
}

/** De qué ingreso salió el disco y por qué manos pasó (`GET /api/discs/:id/history`). */
export interface DiscHistoryApi {
  intake: { id: string; supplier: string; invoiceNumber: string; date: string }
  /** Los más recientes primero. */
  uses: DiscUseApi[]
}

export interface UserApi {
  id: string
  email: string
  name: string
  role: 'ADMIN' | 'TECHNICIAN'
  active: boolean
}

/** Los discos cuelgan de inventario: una entrega o un ingreso refresca existencias y discos juntos. */
export const discKeys = {
  list: (filter: DiscFilter = {}) => [...inventoryKeys.all, 'discs', filter] as const,
  next: (series: DiscSeries) => [...inventoryKeys.all, 'next-number', series] as const,
  detail: (id: string) => [...inventoryKeys.all, 'discs', 'detail', id] as const,
  history: (id: string) => [...inventoryKeys.all, 'discs', 'history', id] as const,
}
export const userKeys = { all: ['users'] as const }

export const fetchDiscs = (filter: DiscFilter = {}): Promise<DiscApi[]> =>
  api.unwrap<DiscApi[]>(api.client.GET('/api/discs', { params: { query: filter } } as never) as never)

export const fetchNextNumber = (series: DiscSeries): Promise<NumberSuggestion> =>
  api.unwrap<NumberSuggestion>(api.client.GET('/api/discs/next-number', { params: { query: { series } } } as never) as never)

export const assignDiscNumber = (id: string, body: { series: DiscSeries; sequence: number }): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.PUT('/api/discs/{id}/number', { params: { path: { id } }, body } as never) as never)

export const deliverDisc = (id: string, recipientId: string): Promise<DeliveryResult> =>
  api.unwrap<DeliveryResult>(api.client.POST('/api/discs/{id}/delivery', { params: { path: { id } }, body: { recipientId } } as never) as never)

export const fetchDisc = (id: string): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.GET('/api/discs/{id}', { params: { path: { id } } } as never) as never)

export const fetchDiscHistory = (id: string): Promise<DiscHistoryApi> =>
  api.unwrap<DiscHistoryApi>(api.client.GET('/api/discs/{id}/history' as never, { params: { path: { id } } } as never) as never)

export const useDiscQuery = (id: string) => useQuery({ queryKey: discKeys.detail(id), queryFn: () => fetchDisc(id) })

export const useDiscHistoryQuery = (id: string) => useQuery({ queryKey: discKeys.history(id), queryFn: () => fetchDiscHistory(id) })

export const fetchUsers = (): Promise<UserApi[]> => api.unwrap<UserApi[]>(api.client.GET('/api/users') as never)

export const useDiscsQuery = (filter: DiscFilter, enabled = true) => useQuery({ queryKey: discKeys.list(filter), queryFn: () => fetchDiscs(filter), enabled })

export const useNextNumberQuery = (series: DiscSeries, enabled: boolean) =>
  useQuery({ queryKey: discKeys.next(series), queryFn: () => fetchNextNumber(series), enabled })

export const useUsersQuery = () => useQuery({ queryKey: userKeys.all, queryFn: fetchUsers })

export interface DeliverInput {
  discId: string
  /** Solo si el disco aún no tiene número: se asigna antes de entregarlo. */
  number?: { series: DiscSeries; sequence: number }
  recipientId: string
}

/**
 * Entrega un disco: si no tiene número, primero se lo asigna (regla 1: el número va antes de la entrega).
 * Al terminar, bien o mal, refresca inventario: si el número quedó asignado y la entrega falló, el disco ya aparece numerado.
 */
export function useDeliverDisc() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ discId, number, recipientId }: DeliverInput) => {
      if (number) await assignDiscNumber(discId, number)
      return deliverDisc(discId, recipientId)
    },
    onSettled: () => client.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

export interface ReturnResult {
  discId: string
  number: string
  status: DiscStatusApi
  outcome: ReturnOutcome
  endDate: string
}

export const returnDisc = (id: string, body: { endDate: string; outcome: ReturnOutcome }): Promise<ReturnResult> =>
  api.unwrap<ReturnResult>(api.client.POST('/api/discs/{id}/return', { params: { path: { id } }, body } as never) as never)

/** Devuelve un disco en uso; al terminar refresca inventario (existencias y discos). */
export function useReturnDisc() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ discId, ...body }: { discId: string; endDate: string; outcome: ReturnOutcome }) => returnDisc(discId, body),
    onSuccess: () => client.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}
