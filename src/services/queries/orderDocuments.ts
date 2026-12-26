// ===== PDF de las órdenes: subida, bandeja de revisión, asociación y descarga =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `OrderDocumentView` del backend.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { DocumentKindApi, DocumentReadingApi, ReviewReasonApi } from '../../domain/reviewDocsApi'
import { orderKeys } from './orders'

export interface OrderDocumentApi {
  id: string
  kind: DocumentKindApi
  /** Nombre original, solo para mostrar. */
  name: string
  size: number
  status: 'LINKED' | 'PENDING_REVIEW'
  orderId: string | null
  /** Número que traía el nombre del archivo, si traía uno claro. */
  detectedNumber: string | null
  /** Lo leído del contenido: una propuesta para revisar. */
  reading: DocumentReadingApi | null
  reviewReason: ReviewReasonApi | null
  uploadedAt: string
}

/** Bajo `['orders']`: asociar un PDF también cambia lo que se ve de la orden. */
export const documentKeys = {
  all: [...orderKeys.all, 'documents'] as const,
  pending: () => [...documentKeys.all, 'pending'] as const,
  order: (orderId: string) => [...documentKeys.all, 'order', orderId] as const,
}

export const fetchPendingDocuments = (): Promise<OrderDocumentApi[]> =>
  api.unwrap<OrderDocumentApi[]>(api.client.GET('/api/order-documents/pending', {} as never) as never)

export const fetchOrderDocuments = (id: string): Promise<OrderDocumentApi[]> =>
  api.unwrap<OrderDocumentApi[]>(api.client.GET('/api/orders/{id}/documents', { params: { path: { id } } } as never) as never)

export const assignDocument = (id: string, number: string): Promise<OrderDocumentApi> =>
  api.unwrap<OrderDocumentApi>(api.client.PUT('/api/order-documents/{id}/order', { params: { path: { id } }, body: { number } } as never) as never)

/** El navegador pone el `multipart/form-data` con su separador. */
export function uploadDocument(file: File, kind: DocumentKindApi): Promise<OrderDocumentApi> {
  const form = new FormData()
  form.append('kind', kind)
  form.append('file', file)
  return api.unwrap<OrderDocumentApi>(api.client.POST('/api/order-documents', { body: {}, bodySerializer: () => form } as never) as never)
}

export const downloadDocument = (id: string): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET('/api/order-documents/{id}/file', { params: { path: { id } }, parseAs: 'blob' } as never) as never)

export const usePendingDocumentsQuery = (enabled = true) => useQuery({ queryKey: documentKeys.pending(), queryFn: fetchPendingDocuments, enabled })

export const useOrderDocumentsQuery = (orderId: string) => useQuery({ queryKey: documentKeys.order(orderId), queryFn: () => fetchOrderDocuments(orderId) })

/** Subir o asociar refresca la bandeja y las órdenes. */
function useDocumentMutation<V>(mutationFn: (v: V) => Promise<OrderDocumentApi>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: orderKeys.all }) })
}

export const useUploadDocument = () => useDocumentMutation(({ file, kind }: { file: File; kind: DocumentKindApi }) => uploadDocument(file, kind))
export const useAssignDocument = () => useDocumentMutation(({ id, number }: { id: string; number: string }) => assignDocument(id, number.trim()))
