// ===== Papeles de una orden y datos de VANTIA: consultas al servidor =====
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { InvoiceApi, LabImage, LabProfileApi, LabProfileBody, TicketKind } from '../../domain/papersApi'
import { orderKeys } from './orders'

export const paperKeys = {
  invoices: (orderId: string) => [...orderKeys.all, 'invoices', orderId] as const,
  profile: ['lab-profile'] as const,
  image: (image: LabImage) => ['lab-profile', image] as const,
}

export const fetchInvoices = (orderId: string): Promise<InvoiceApi[]> =>
  api.unwrap<InvoiceApi[]>(api.client.GET('/api/orders/{orderId}/invoices', { params: { path: { orderId } } } as never) as never)

export const issueInvoice = (orderId: string): Promise<InvoiceApi> =>
  api.unwrap<InvoiceApi>(api.client.POST('/api/orders/{orderId}/invoices', { params: { path: { orderId } } } as never) as never)

export const downloadInvoice = (orderId: string, invoiceId: string): Promise<Blob> =>
  api.unwrap<Blob>(
    api.client.GET('/api/orders/{orderId}/invoices/{invoiceId}/file', { params: { path: { orderId, invoiceId } }, parseAs: 'blob' } as never) as never,
  )

export const downloadTicket = (orderId: string, kind: TicketKind): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET(`/api/orders/{orderId}/${kind}`, { params: { path: { orderId } }, parseAs: 'blob' } as never) as never)

export const fetchLabProfile = (): Promise<LabProfileApi> => api.unwrap<LabProfileApi>(api.client.GET('/api/lab-profile') as never)

export const saveLabProfile = (body: LabProfileBody): Promise<LabProfileApi> =>
  api.unwrap<LabProfileApi>(api.client.PUT('/api/lab-profile', { body } as never) as never)

export const fetchLabImage = (image: LabImage): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET(`/api/lab-profile/${image}`, { parseAs: 'blob' } as never) as never)

export function uploadLabImage({ image, file }: { image: LabImage; file: File }): Promise<LabProfileApi> {
  const form = new FormData()
  form.append('file', file)
  return api.unwrap<LabProfileApi>(api.client.PUT(`/api/lab-profile/${image}`, { body: {}, bodySerializer: () => form } as never) as never)
}

export const useInvoicesQuery = (orderId: string) => useQuery({ queryKey: paperKeys.invoices(orderId), queryFn: () => fetchInvoices(orderId) })

/** También si falla: otra persona pudo sacar una al mismo tiempo. */
export function useIssueInvoice(orderId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => issueInvoice(orderId),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: paperKeys.invoices(orderId) }), client.invalidateQueries({ queryKey: ['audit'] })]),
  })
}

export const useLabProfileQuery = () => useQuery({ queryKey: paperKeys.profile, queryFn: fetchLabProfile })

export const useLabImageQuery = (image: LabImage, enabled: boolean) =>
  useQuery({ queryKey: paperKeys.image(image), queryFn: () => fetchLabImage(image), enabled })

/** La clave del perfil incluye las de sus imágenes: guardar algo vuelve a leer todo. */
function useLabProfileMutation<V>(mutationFn: (v: V) => Promise<LabProfileApi>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: paperKeys.profile }), client.invalidateQueries({ queryKey: ['audit'] })]),
  })
}

export const useSaveLabProfile = () => useLabProfileMutation(saveLabProfile)
export const useUploadLabImage = () => useLabProfileMutation(uploadLabImage)
