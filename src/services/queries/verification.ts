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
    pendingQuoteLines: number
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
  /** Nulo = vigente; si no, se conserva marcada y ya no cuenta. */
  revertedAt: string | null
  revertedById: string | null
  revertReason: string | null
}

/** Bajo `['orders']`: verificar cambia lo que se ve de la orden. */
export const verificationKeys = {
  all: [...orderKeys.all, 'verification'] as const,
  status: (orderId: string) => [...verificationKeys.all, orderId, 'status'] as const,
  list: (orderId: string) => [...verificationKeys.all, orderId, 'list'] as const,
}

export const fetchVerificationStatus = (orderId: string): Promise<VerificationStatusApi> =>
  api.unwrap<VerificationStatusApi>(api.client.GET('/api/orders/{orderId}/verification-status', { params: { path: { orderId } } } as never) as never)

export const fetchVerifications = (orderId: string): Promise<VerificationApi[]> =>
  api.unwrap<VerificationApi[]>(api.client.GET('/api/orders/{orderId}/verifications', { params: { path: { orderId } } } as never) as never)

export const verifyProcedure = (orderId: string, procedureId: string, body: { discId: string; pieces: number }): Promise<VerificationApi> =>
  api.unwrap<VerificationApi>(
    api.client.POST('/api/orders/{orderId}/procedures/{procedureId}/verifications', { params: { path: { orderId, procedureId } }, body } as never) as never,
  )

export const revertVerification = (orderId: string, id: string, reason: string): Promise<VerificationApi> =>
  api.unwrap<VerificationApi>(
    api.client.POST('/api/orders/{orderId}/verifications/{id}/revert', { params: { path: { orderId, id } }, body: { reason } } as never) as never,
  )

export const useVerificationStatusQuery = (orderId: string) =>
  useQuery({ queryKey: verificationKeys.status(orderId), queryFn: () => fetchVerificationStatus(orderId) })

export const useVerificationsQuery = (orderId: string) => useQuery({ queryKey: verificationKeys.list(orderId), queryFn: () => fetchVerifications(orderId) })

/** Confirmar o revertir refresca la verificación y las órdenes. */
function useVerificationMutation<V>(mutationFn: (v: V) => Promise<VerificationApi>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: orderKeys.all }) })
}

export const useVerifyProcedure = () =>
  useVerificationMutation(({ orderId, procedureId, discId, pieces }: { orderId: string; procedureId: string; discId: string; pieces: number }) =>
    verifyProcedure(orderId, procedureId, { discId, pieces }),
  )

export const useRevertVerification = () =>
  useVerificationMutation(({ orderId, id, reason }: { orderId: string; id: string; reason: string }) => revertVerification(orderId, id, reason.trim()))
