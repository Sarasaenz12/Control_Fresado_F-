// ===== Abonos: consultas al servidor =====
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { ClientReceiptApi, CollectionApi, PaymentApi, PaymentBody } from '../../domain/paymentsApi'
import { orderKeys, type OrderList, type OrderListParams } from './orders'

/** Bajo `['orders']`: un cambio de precio o un abono mueve el saldo, la ficha y las listas a la vez. */
export const paymentKeys = {
  order: (orderId: string) => [...orderKeys.all, 'payments', orderId] as const,
  receipts: (orderId: string) => [...orderKeys.all, 'client-receipts', orderId] as const,
  counts: () => [...orderKeys.all, 'list', 'payment-counts'] as const,
  collection: (group: CollectionApi, params: OrderListParams) => [...orderKeys.all, 'list', 'payments', group, params] as const,
}

const ids = (orderId: string, paymentId?: string) => ({ path: { orderId, ...(paymentId && { paymentId }) } })

export const fetchPayments = (orderId: string): Promise<PaymentApi[]> =>
  api.unwrap<PaymentApi[]>(api.client.GET('/api/orders/{orderId}/payments', { params: ids(orderId) } as never) as never)

export const fetchPaymentCounts = (): Promise<Record<CollectionApi, number>> =>
  api.unwrap<Record<CollectionApi, number>>(api.client.GET('/api/payments/counts') as never)

export const fetchCollection = (group: CollectionApi, params: OrderListParams): Promise<OrderList> =>
  api.unwrap<OrderList>(api.client.GET('/api/payments/{group}/orders', { params: { path: { group }, query: params } } as never) as never)

export const recordPayment = (orderId: string, body: PaymentBody): Promise<PaymentApi> =>
  api.unwrap<PaymentApi>(api.client.POST('/api/orders/{orderId}/payments', { params: ids(orderId), body } as never) as never)

export const voidPayment = ({ orderId, paymentId, reason }: { orderId: string; paymentId: string; reason: string }): Promise<PaymentApi> =>
  api.unwrap<PaymentApi>(
    api.client.POST('/api/orders/{orderId}/payments/{paymentId}/void', { params: ids(orderId, paymentId), body: { reason } } as never) as never,
  )

export function uploadReceipt({ orderId, paymentId, file }: { orderId: string; paymentId: string; file: File }): Promise<PaymentApi> {
  const form = new FormData()
  form.append('file', file)
  return api.unwrap<PaymentApi>(
    api.client.PUT('/api/orders/{orderId}/payments/{paymentId}/receipt', {
      params: ids(orderId, paymentId),
      body: {},
      bodySerializer: () => form,
    } as never) as never,
  )
}

export const downloadReceipt = (orderId: string, paymentId: string): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET('/api/orders/{orderId}/payments/{paymentId}/receipt', { params: ids(orderId, paymentId), parseAs: 'blob' } as never) as never)

/** El abono con su comprobante. Si el archivo falla, el abono ya quedó: se avisa y se puede subir después. */
export async function savePayment({ orderId, body, file }: { orderId: string; body: PaymentBody; file: File | null }) {
  const payment = await recordPayment(orderId, body)
  if (!file) return { payment }
  try {
    return { payment: await uploadReceipt({ orderId, paymentId: payment.id, file }) }
  } catch (receiptError) {
    return { payment, receiptError }
  }
}

const receiptIds = (orderId: string, receiptId: string) => ({ path: { orderId, receiptId } })

export const fetchClientReceipts = (orderId: string): Promise<ClientReceiptApi[]> =>
  api.unwrap<ClientReceiptApi[]>(api.client.GET('/api/orders/{orderId}/client-receipts', { params: ids(orderId) } as never) as never)

export const downloadClientReceipt = (orderId: string, receiptId: string): Promise<Blob> =>
  api.unwrap<Blob>(
    api.client.GET('/api/orders/{orderId}/client-receipts/{receiptId}/file', { params: receiptIds(orderId, receiptId), parseAs: 'blob' } as never) as never,
  )

export const rejectClientReceipt = ({ orderId, receiptId, reason }: { orderId: string; receiptId: string; reason: string }): Promise<ClientReceiptApi> =>
  api.unwrap<ClientReceiptApi>(
    api.client.POST('/api/orders/{orderId}/client-receipts/{receiptId}/reject', { params: receiptIds(orderId, receiptId), body: { reason } } as never) as never,
  )

export const useClientReceiptsQuery = (orderId: string) => useQuery({ queryKey: paymentKeys.receipts(orderId), queryFn: () => fetchClientReceipts(orderId) })

export const usePaymentsQuery = (orderId: string) => useQuery({ queryKey: paymentKeys.order(orderId), queryFn: () => fetchPayments(orderId) })

export const usePaymentCountsQuery = () => useQuery({ queryKey: paymentKeys.counts(), queryFn: fetchPaymentCounts })

export const useCollectionQuery = (group: CollectionApi, params: OrderListParams) =>
  useQuery({ queryKey: paymentKeys.collection(group, params), queryFn: () => fetchCollection(group, params), placeholderData: keepPreviousData })

/** También si falla: el saldo pudo cambiar desde otro equipo. */
function usePaymentMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: orderKeys.all }) })
}

export const useSavePayment = () => usePaymentMutation(savePayment)
export const useVoidPayment = () => usePaymentMutation(voidPayment)
export const useUploadReceipt = () => usePaymentMutation(uploadReceipt)
export const useRejectClientReceipt = () => usePaymentMutation(rejectClientReceipt)
