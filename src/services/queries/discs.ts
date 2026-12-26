// ===== Discos: consultas al servidor (los usuarios están en `users.ts`) =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `DiscView`, y `DeliveryView` del backend.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { HistoricalBody } from '../../domain/historicalDiscApi'
import type { OrderAreaApi } from '../../domain/orderListApi'
import { api } from '../api'
import type { DiscSeries } from '../../domain/deliveryDraft'
import type { ReturnOutcome } from '../../domain/returnDraft'
import { fetchAudit } from './audit'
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
  /** Null en un disco histórico: su compra no está documentada. */
  intake: { id: string; supplier: string; invoiceNumber: string; date: string } | null
  /** Lo que se sabe de antes de Vantia; null en los demás. */
  historical: { area: OrderAreaApi; deliveredOn: string | null; endedOn: string | null; notes: string | null } | null
  /** Los más recientes primero. */
  uses: DiscUseApi[]
}

/** Los discos cuelgan de inventario: una entrega o un ingreso refresca existencias y discos juntos. */
export const discKeys = {
  list: (filter: DiscFilter = {}) => [...inventoryKeys.all, 'discs', filter] as const,
  next: (series: DiscSeries) => [...inventoryKeys.all, 'next-number', series] as const,
  detail: (id: string) => [...inventoryKeys.all, 'discs', 'detail', id] as const,
  history: (id: string) => [...inventoryKeys.all, 'discs', 'history', id] as const,
  availability: (series: DiscSeries, sequence: number) => [...inventoryKeys.all, 'number-availability', series, sequence] as const,
  audit: (id: string) => [...inventoryKeys.all, 'discs', 'audit', id] as const,
}

/** ¿Está libre ese número? (`GET /api/discs/number-availability`). */
export interface NumberAvailability extends NumberSuggestion {
  available: boolean
  reason: 'TAKEN' | 'BURNED' | null
}

export const fetchNumberAvailability = (series: DiscSeries, sequence: number): Promise<NumberAvailability> =>
  api.unwrap<NumberAvailability>(api.client.GET('/api/discs/number-availability' as never, { params: { query: { series, sequence } } } as never) as never)

/** Se consulta mientras se escribe; cada número queda en caché. */
export const useNumberAvailabilityQuery = (series: DiscSeries, sequence: number, enabled: boolean) =>
  useQuery({ queryKey: discKeys.availability(series, sequence), queryFn: () => fetchNumberAvailability(series, sequence), enabled, staleTime: 0 })

export interface CorrectNumberBody {
  series: DiscSeries
  sequence: number
  reason: string
}

export const correctDiscNumber = (id: string, body: CorrectNumberBody): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.PUT('/api/discs/{id}/number/correction' as never, { params: { path: { id } }, body } as never) as never)

/** Corrige el número; refresca inventario (discos, sugerencias, disponibilidad y el historial del disco). */
export function useCorrectDiscNumber(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: CorrectNumberBody) => correctDiscNumber(id, { ...body, reason: body.reason.trim() }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: inventoryKeys.all }), client.invalidateQueries({ queryKey: ['audit'] })]),
  })
}

/** La bitácora del disco (`GET /api/audit` con entity Disc): asignación y correcciones de número, entre otros. */
export const useDiscAuditQuery = (id: string) =>
  useQuery({ queryKey: discKeys.audit(id), queryFn: async () => (await fetchAudit({ entity: 'Disc', entityId: id, limit: 200, offset: 0 })).items })

export const fetchDiscs = (filter: DiscFilter = {}): Promise<DiscApi[]> =>
  api.unwrap<DiscApi[]>(api.client.GET('/api/discs', { params: { query: filter } } as never) as never)

export const fetchNextNumber = (series: DiscSeries): Promise<NumberSuggestion> =>
  api.unwrap<NumberSuggestion>(api.client.GET('/api/discs/next-number', { params: { query: { series } } } as never) as never)

export const assignDiscNumber = (id: string, body: { series: DiscSeries; sequence: number }): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.PUT('/api/discs/{id}/number', { params: { path: { id } }, body } as never) as never)

export const deliverDisc = (id: string, recipientId: string): Promise<DeliveryResult> =>
  api.unwrap<DeliveryResult>(api.client.POST('/api/discs/{id}/delivery', { params: { path: { id } }, body: { recipientId } } as never) as never)

export const registerHistoricalDisc = (body: HistoricalBody): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.POST('/api/discs/historical', { body } as never) as never)

/** Registra un disco que ya existía antes de Vantia; no suma existencias. */
export function useRegisterHistoricalDisc() {
  const client = useQueryClient()
  return useMutation({ mutationFn: registerHistoricalDisc, onSuccess: () => client.invalidateQueries({ queryKey: inventoryKeys.all }) })
}

export const fetchDisc = (id: string): Promise<DiscApi> =>
  api.unwrap<DiscApi>(api.client.GET('/api/discs/{id}', { params: { path: { id } } } as never) as never)

export const fetchDiscHistory = (id: string): Promise<DiscHistoryApi> =>
  api.unwrap<DiscHistoryApi>(api.client.GET('/api/discs/{id}/history' as never, { params: { path: { id } } } as never) as never)

export const useDiscQuery = (id: string) => useQuery({ queryKey: discKeys.detail(id), queryFn: () => fetchDisc(id) })

export const useDiscHistoryQuery = (id: string) => useQuery({ queryKey: discKeys.history(id), queryFn: () => fetchDiscHistory(id) })

export const useDiscsQuery = (filter: DiscFilter, enabled = true) => useQuery({ queryKey: discKeys.list(filter), queryFn: () => fetchDiscs(filter), enabled })

export const useNextNumberQuery = (series: DiscSeries, enabled: boolean) =>
  useQuery({ queryKey: discKeys.next(series), queryFn: () => fetchNextNumber(series), enabled })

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
