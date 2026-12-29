// ===== Abonos y saldo de una orden (puro) =====
// El servidor calcula el saldo y el estado; aquí se muestran y se valida lo que se escribe. Los tipos reflejan
// `OrderBalance` y `PaymentView` del backend. El pago nunca frena la producción: lo que falta solo se avisa.
import { fdate } from './labels'
import { statusNoteError } from './orderDetailApi'
import { formatPrice, parsePrice } from './productsApi'
import type { PaymentStatusApi } from './orderListApi'

export type PaymentMethodApi = 'CASH' | 'TRANSFER' | 'CARD' | 'OTHER'
export const PAYMENT_METHOD_LABEL: Record<PaymentMethodApi, string> = { CASH: 'Efectivo', TRANSFER: 'Transferencia', CARD: 'Tarjeta', OTHER: 'Otro' }

export interface BalanceApi {
  /** Suma de los abonos vigentes, en pesos. */
  paid: number
  due: number
  /** Lo que falta para llegar a la mitad del total. */
  toHalf: number
  /** Lo que hay que devolverle al cliente. */
  toReturn: number
  /** false = hay trabajos sin precio: el total puede subir. */
  totalIsFinal: boolean
  /** El estado lo dice el formulario: aún no hay abonos en Vantia. */
  reported: boolean
}

export interface PaymentApi {
  id: string
  amount: number
  /** Día en que pagó, `AAAA-MM-DD`. */
  paidOn: string
  method: PaymentMethodApi
  reference: string | null
  createdBy: string
  createdAt: string
  /** null = vigente. */
  voided: { at: string; by: string; reason: string } | null
  receipt: { name: string; mimeType: string } | null
}

/** Comprobante que subió el cliente desde el catálogo: no es un abono hasta que se anota. */
export interface ClientReceiptApi {
  id: string
  name: string
  mimeType: string
  sentAt: string
  state: 'WAITING' | 'RECORDED' | 'REJECTED'
  rejection: { at: string; by: string; reason: string } | null
}

/** Grupos de la pantalla Pagos, en el orden de sus pestañas. */
export type CollectionApi = 'OWED' | 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUND' | 'TO_REVIEW'
export const COLLECTION_LABEL: Record<CollectionApi, string> = {
  OWED: 'Por cobrar',
  PENDING: 'Pendiente',
  PARTIAL: 'Pago parcial',
  PAID: 'Pagado',
  REFUND: 'Por devolver',
  TO_REVIEW: 'Comprobantes por revisar',
}

interface Payable {
  paymentStatus: PaymentStatusApi
  balance: BalanceApi
  cancellation: unknown
}

/** El formulario dice que hubo un pago, pero no de cuánto: el saldo no se conoce. */
export const isUnconfirmed = (o: Payable) => o.balance.reported && o.paymentStatus !== 'PENDING'

/** El saldo en palabras cuando todavía no es una cifra. */
export function dueText(o: Payable): string {
  if (isUnconfirmed(o)) return 'Sin anotar'
  return o.balance.due === 0 && !o.balance.totalIsFinal && !o.cancellation ? 'Por definir' : formatPrice(o.balance.due)
}

/** Lo que hay que saber del pago de la orden; null = nada pendiente por avisar. */
export function paymentNotice(o: Payable): string | null {
  const { toHalf, toReturn } = o.balance
  if (o.cancellation) return toReturn > 0 ? `Por devolver al cliente: ${formatPrice(toReturn)}. Al devolverlo, anula el abono con ese motivo.` : null
  if (toReturn > 0) return `Saldo a favor del cliente: ${formatPrice(toReturn)}.`
  if (isUnconfirmed(o)) return 'El formulario dice que ya hubo un pago. Anótalo aquí para llevar el saldo.'
  return toHalf > 0 ? `Falta abono: ${formatPrice(toHalf)} para el 50 %.` : null
}

export type AmountChoice = 'HALF' | 'FULL' | 'OTHER'
export interface AmountOption {
  value: AmountChoice
  label: string
  /** null = se escribe. */
  amount: number | null
}

/** Qué se puede abonar: la mitad y el saldo llenan el valor solos. Sin el total definitivo no hay «pago completo». */
export function amountOptions({ due, toHalf, totalIsFinal }: BalanceApi): AmountOption[] {
  return [
    ...(toHalf > 0 ? [{ value: 'HALF' as const, label: 'Pago del 50 %', amount: toHalf }] : []),
    ...(totalIsFinal && due > 0 ? [{ value: 'FULL' as const, label: 'Pago completo', amount: due }] : []),
    { value: 'OTHER', label: 'Otro valor', amount: null },
  ]
}

/** ¿Se le puede anotar un abono? Ni cancelada ni con todo pagado. */
export const canPay = ({ cancellation, balance }: Payable) => !cancellation && (balance.due > 0 || !balance.totalIsFinal)

export interface PaymentDraft {
  amount: string
  paidOn: string
  method: PaymentMethodApi
  reference: string
}
export interface PaymentBody {
  amount: number
  paidOn: string
  method: PaymentMethodApi
  reference?: string
  /** El comprobante del cliente con que se anota. */
  clientReceiptId?: string
}
export type PaymentErrors = Partial<Record<keyof PaymentDraft, string>>

export function paymentBody(
  d: PaymentDraft,
  { due, totalIsFinal }: BalanceApi,
  today: string,
): { ok: true; body: PaymentBody } | { ok: false; errors: PaymentErrors } {
  const amount = parsePrice(d.amount)
  const reference = d.reference.trim()
  const errors: PaymentErrors = {}
  if (amount === null) errors.amount = 'Escribe el valor en pesos, sin centavos.'
  else if (totalIsFinal && amount > due) errors.amount = `No puede ser mayor que el saldo: ${formatPrice(due)}.`
  if (!d.paidOn) errors.paidOn = 'Elige el día en que pagó.'
  else if (d.paidOn > today) errors.paidOn = 'No puede ser posterior a hoy.'
  if (d.method === 'OTHER' && !reference) errors.reference = 'Escribe cómo pagó.'
  if (amount === null || Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, body: { amount, paidOn: d.paidOn, method: d.method, ...(reference && { reference }) } }
}

export const reasonError = statusNoteError

/** «Transferencia · 26 dic 2026 · Nequi 123». */
export const paymentDetail = (p: Pick<PaymentApi, 'method' | 'paidOn' | 'reference'>) =>
  [PAYMENT_METHOD_LABEL[p.method] ?? p.method, fdate(p.paidOn), p.reference].filter(Boolean).join(' · ')

/** Una transferencia vigente sin su comprobante se marca; en las demás formas no hace falta. */
export const lacksReceipt = (p: PaymentApi) => !p.voided && !p.receipt && p.method === 'TRANSFER'
