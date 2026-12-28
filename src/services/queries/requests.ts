// ===== Lo que pide el cliente en una orden y sus archivos: consultas al servidor =====
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { OrderBriefApi, OrderFileApi, OrderRequestApi, RequestBody } from '../../domain/requestApi'
import { orderKeys } from './orders'

export const requestKeys = {
  request: (orderId: string) => [...orderKeys.all, 'request', orderId] as const,
  brief: (orderId: string) => [...orderKeys.all, 'brief', orderId] as const,
}

const ids = (orderId: string, fileId?: string) => ({ path: { orderId, ...(fileId && { fileId }) } })

export const fetchRequest = (orderId: string): Promise<OrderRequestApi> =>
  api.unwrap<OrderRequestApi>(api.client.GET('/api/orders/{orderId}/request', { params: ids(orderId) } as never) as never)

export const saveRequest = ({ orderId, body }: { orderId: string; body: RequestBody }): Promise<OrderRequestApi> =>
  api.unwrap<OrderRequestApi>(api.client.PUT('/api/orders/{orderId}/request', { params: ids(orderId), body } as never) as never)

export const fetchBrief = (orderId: string): Promise<OrderBriefApi> =>
  api.unwrap<OrderBriefApi>(api.client.GET('/api/orders/{orderId}/brief', { params: ids(orderId) } as never) as never)

export function uploadOrderFile(orderId: string, file: File, onProgress?: (percent: number) => void): Promise<OrderFileApi> {
  const form = new FormData()
  form.append('file', file)
  return api.upload<OrderFileApi>('POST', `/api/orders/${orderId}/files`, form, onProgress)
}

export const downloadOrderFile = (orderId: string, fileId: string): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET('/api/orders/{orderId}/files/{fileId}/file', { params: ids(orderId, fileId), parseAs: 'blob' } as never) as never)

export const removeOrderFile = ({ orderId, fileId, reason }: { orderId: string; fileId: string; reason: string }): Promise<void> =>
  api.unwrap<void>(api.client.POST('/api/orders/{orderId}/files/{fileId}/remove', { params: ids(orderId, fileId), body: { reason } } as never) as never)

/** Uno tras otro: son pesados, y así el aviso dice en cuál va. Si uno falla, los anteriores ya quedaron. */
export async function uploadOrderFiles({
  orderId,
  files,
  onProgress,
}: {
  orderId: string
  files: File[]
  onProgress?: (current: number, percent: number) => void
}) {
  for (const [i, file] of files.entries()) await uploadOrderFile(orderId, file, (percent) => onProgress?.(i + 1, percent))
}

/** Lo que se escribió al crear una orden: va después de crearla, porque necesita su id. */
export async function saveNewOrderRequest({ orderId, body, files }: { orderId: string; body: RequestBody | null; files: File[] }) {
  if (body) await saveRequest({ orderId, body })
  await uploadOrderFiles({ orderId, files })
}

export const useRequestQuery = (orderId: string) => useQuery({ queryKey: requestKeys.request(orderId), queryFn: () => fetchRequest(orderId) })
export const useBriefQuery = (orderId: string) => useQuery({ queryKey: requestKeys.brief(orderId), queryFn: () => fetchBrief(orderId) })

/** También si falla: de varios archivos, los primeros sí pudieron quedar. */
function useRequestMutation<V extends { orderId: string }, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: (_data, _error, { orderId }) =>
      Promise.all([requestKeys.request(orderId), requestKeys.brief(orderId), ['audit']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

export const useSaveRequest = () => useRequestMutation(saveRequest)
export const useUploadOrderFiles = () => useRequestMutation(uploadOrderFiles)
export const useRemoveOrderFile = () => useRequestMutation(removeOrderFile)
export const useSaveNewOrderRequest = () => useRequestMutation(saveNewOrderRequest)
