// ===== Verificación de fresado: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `OrderAssessment` y `VerificationView`.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { OrderAreaApi } from '../../domain/orderListApi'
import type { LineStatusApi, OrderVerificationApi } from '../../domain/verificationApi'
import { orderKeys } from './orders'

export interface LineAssessmentApi {
  procedureId: string
  workType: string
  requested: number
  /** Piezas válidas confirmadas (suma de los discos). */
  valid: number
  /** Rehechas: no cuentan como válidas. */
  reprocessed: number
  /** `valid - requested`: negativo = faltan, positivo = sobran. */
  difference: number
  status: LineStatusApi
  discrepancy: 'SHORTAGE' | 'EXCESS' | null
}

export interface VerificationStatusApi {
  status: OrderVerificationApi
  lines: LineAssessmentApi[]
  progress: {
    requested: number
    valid: number
    physical: number
    verifiedLines: number
    totalLines: number
    percent: number
  }
}

export interface VerificationApi {
  id: string
  orderId: string
  procedureId: string
  /** Id interno del disco (la pantalla muestra su número). */
  discId: string
  pieces: number
  discArea: OrderAreaApi | null
  orderArea: OrderAreaApi
  /** El disco es de otra área que la orden: se advierte, no se bloquea. */
  areaWarning: boolean
  verifiedById: string
  verifiedAt: string
  /** Día real de fresado (`AAAA-MM-DD`); nulo si no se sabe. */
  milledOn: string | null
  notes: string | null
  /** Nulo = vigente; si no, se conserva marcada y ya no cuenta. */
  revertedAt: string | null
  revertedById: string | null
  revertReason: string | null
}

export interface ReprocessApi {
  id: string
  orderId: string
  procedureId: string
  /** Fresado (verificación) que se rehízo. */
  originalVerificationId: string
  discId: string
  pieces: number
  reason: string
  createdById: string
  createdAt: string
  revertedAt: string | null
  revertedById: string | null
  revertReason: string | null
}

/** Un disco y las piezas que salieron de él. */
export interface MillingEntryApi {
  discId: string
  pieces: number
}

/** Todos los discos con que se fresó un trabajo: el servidor guarda todos o ninguno. */
export interface MillingInput {
  entries: MillingEntryApi[]
  milledOn: string | null
  notes: string
}

export interface ReprocessInput {
  originalVerificationId: string
  reason: string
  entries: MillingEntryApi[]
}

/** Un procedimiento con piezas de menos o de más, con su orden (`GET /api/discrepancies`). */
export interface DiscrepancyApi {
  orderId: string
  orderNumber: string
  client: string
  area: OrderAreaApi
  procedureId: string
  workType: string
  requested: number
  valid: number
  difference: number
  discrepancy: 'SHORTAGE' | 'EXCESS'
  /** Cuándo apareció; null si no quedó en el historial. */
  detectedAt: string | null
}

/** Una discrepancia que ya se corrigió, con las cantidades que tenía (`GET /api/discrepancies/resolved`). */
export interface ResolvedDiscrepancyApi extends DiscrepancyApi {
  resolvedAt: string
}

/** Un reproceso con su orden y su procedimiento (`GET /api/reprocesses`). */
export interface ReprocessListItemApi extends ReprocessApi {
  orderNumber: string
  client: string
  area: OrderAreaApi
  workType: string
  /** Disco del fresado que se repitió. */
  originalDiscId: string | null
}

/** Lo fresado y reprocesado con un disco, con su orden (`GET /api/discs/:id/milling`). */
export interface DiscMillingApi {
  verifications: (VerificationApi & { orderNumber: string; client: string; area: OrderAreaApi; workType: string })[]
  reprocesses: ReprocessListItemApi[]
}

/** Cuántas órdenes hay en cada estado de verificación y cuáles faltan por verificar (`GET /api/verification/overview`). */
export interface VerificationOverviewApi {
  counts: Record<OrderVerificationApi, number>
  toVerify: {
    orderId: string
    orderNumber: string
    client: string
    area: OrderAreaApi
    receivedAt: string
    status: OrderVerificationApi
    requested: number
    valid: number
    percent: number
  }[]
}

/** Bajo `['orders']`: verificar cambia lo que se ve de la orden. */
export const verificationKeys = {
  all: [...orderKeys.all, 'verification'] as const,
  status: (orderId: string) => [...verificationKeys.all, orderId, 'status'] as const,
  list: (orderId: string) => [...verificationKeys.all, orderId, 'list'] as const,
  reprocesses: (orderId: string) => [...verificationKeys.all, orderId, 'reprocesses'] as const,
  discrepancies: () => [...verificationKeys.all, 'discrepancies'] as const,
  resolvedDiscrepancies: () => [...verificationKeys.all, 'discrepancies', 'resolved'] as const,
  allReprocesses: () => [...verificationKeys.all, 'reprocesses'] as const,
  disc: (discId: string) => [...verificationKeys.all, 'disc', discId] as const,
  overview: () => [...verificationKeys.all, 'overview'] as const,
}

export const fetchVerificationStatus = (orderId: string): Promise<VerificationStatusApi> =>
  api.unwrap<VerificationStatusApi>(api.client.GET('/api/orders/{orderId}/verification-status', { params: { path: { orderId } } } as never) as never)

export const fetchVerifications = (orderId: string): Promise<VerificationApi[]> =>
  api.unwrap<VerificationApi[]>(api.client.GET('/api/orders/{orderId}/verifications', { params: { path: { orderId } } } as never) as never)

export const verifyMilling = (orderId: string, procedureId: string, body: MillingInput): Promise<VerificationApi[]> =>
  api.unwrap<VerificationApi[]>(
    api.client.POST('/api/orders/{orderId}/procedures/{procedureId}/milling', { params: { path: { orderId, procedureId } }, body } as never) as never,
  )

export const revertVerification = (orderId: string, id: string, reason: string): Promise<VerificationApi> =>
  api.unwrap<VerificationApi>(
    api.client.POST('/api/orders/{orderId}/verifications/{id}/revert', { params: { path: { orderId, id } }, body: { reason } } as never) as never,
  )

export const fetchReprocesses = (orderId: string): Promise<ReprocessApi[]> =>
  api.unwrap<ReprocessApi[]>(api.client.GET('/api/orders/{orderId}/reprocesses', { params: { path: { orderId } } } as never) as never)

export const registerReprocess = (orderId: string, procedureId: string, body: ReprocessInput): Promise<ReprocessApi[]> =>
  api.unwrap<ReprocessApi[]>(
    api.client.POST('/api/orders/{orderId}/procedures/{procedureId}/reprocess-milling', { params: { path: { orderId, procedureId } }, body } as never) as never,
  )

export const revertReprocess = (orderId: string, id: string, reason: string): Promise<ReprocessApi> =>
  api.unwrap<ReprocessApi>(
    api.client.POST('/api/orders/{orderId}/reprocesses/{id}/revert', { params: { path: { orderId, id } }, body: { reason } } as never) as never,
  )

export const fetchDiscrepancies = (): Promise<DiscrepancyApi[]> =>
  api.unwrap<DiscrepancyApi[]>(api.client.GET('/api/discrepancies' as never, {} as never) as never)

export const fetchAllReprocesses = (): Promise<ReprocessListItemApi[]> =>
  api.unwrap<ReprocessListItemApi[]>(api.client.GET('/api/reprocesses' as never, {} as never) as never)

export const fetchDiscMilling = (discId: string): Promise<DiscMillingApi> =>
  api.unwrap<DiscMillingApi>(api.client.GET('/api/discs/{id}/milling' as never, { params: { path: { id: discId } } } as never) as never)

export const useDiscMillingQuery = (discId: string) => useQuery({ queryKey: verificationKeys.disc(discId), queryFn: () => fetchDiscMilling(discId) })

export const fetchVerificationOverview = (): Promise<VerificationOverviewApi> =>
  api.unwrap<VerificationOverviewApi>(api.client.GET('/api/verification/overview' as never, {} as never) as never)

export const useVerificationOverviewQuery = () => useQuery({ queryKey: verificationKeys.overview(), queryFn: fetchVerificationOverview })

export const useDiscrepanciesQuery = (enabled = true) => useQuery({ queryKey: verificationKeys.discrepancies(), queryFn: fetchDiscrepancies, enabled })

export const fetchResolvedDiscrepancies = (): Promise<ResolvedDiscrepancyApi[]> =>
  api.unwrap<ResolvedDiscrepancyApi[]>(api.client.GET('/api/discrepancies/resolved' as never, {} as never) as never)

export const useResolvedDiscrepanciesQuery = () => useQuery({ queryKey: verificationKeys.resolvedDiscrepancies(), queryFn: fetchResolvedDiscrepancies })

export const useAllReprocessesQuery = () => useQuery({ queryKey: verificationKeys.allReprocesses(), queryFn: fetchAllReprocesses })

/** Es de Camila: con otro rol no se pide (`enabled`). */
export const useVerificationStatusQuery = (orderId: string, enabled = true) =>
  useQuery({ queryKey: verificationKeys.status(orderId), queryFn: () => fetchVerificationStatus(orderId), enabled })

export const useVerificationsQuery = (orderId: string) => useQuery({ queryKey: verificationKeys.list(orderId), queryFn: () => fetchVerifications(orderId) })

/** Confirmar o revertir refresca la verificación y las órdenes. */
function useVerificationMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: orderKeys.all }) })
}

type OfWork<B> = B & { orderId: string; procedureId: string }

export const useVerifyMilling = () =>
  useVerificationMutation(({ orderId, procedureId, ...body }: OfWork<MillingInput>) => verifyMilling(orderId, procedureId, body))

export const useRevertVerification = () =>
  useVerificationMutation(({ orderId, id, reason }: { orderId: string; id: string; reason: string }) => revertVerification(orderId, id, reason.trim()))

export const useReprocessesQuery = (orderId: string) => useQuery({ queryKey: verificationKeys.reprocesses(orderId), queryFn: () => fetchReprocesses(orderId) })

/** Rehacer piezas de un fresado ya verificado: suman a las físicas, nunca a las válidas. */
export const useRegisterReprocess = () =>
  useVerificationMutation(({ orderId, procedureId, ...body }: OfWork<ReprocessInput>) =>
    registerReprocess(orderId, procedureId, { ...body, reason: body.reason.trim() }),
  )

export const useRevertReprocess = () =>
  useVerificationMutation(({ orderId, id, reason }: { orderId: string; id: string; reason: string }) => revertReprocess(orderId, id, reason.trim()))
