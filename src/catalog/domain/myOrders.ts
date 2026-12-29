// ===== Los pedidos que el cliente ya envió, como se los cuenta VANTIA (puro) =====
import { money } from './products'

export const ORDER_STATES = ['RECEIVED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] as const
export type OrderState = (typeof ORDER_STATES)[number]
export const STATE_LABEL: Record<OrderState, string> = {
  RECEIVED: 'Recibida',
  IN_PRODUCTION: 'En producción',
  READY: 'Lista',
  DELIVERED: 'Entregada',
}

export interface MyOrderSummary {
  id: string
  number: string
  /** Instante (ISO 8601). */
  receivedAt: string
  /** `AAAA-MM-DD`. */
  dueDate: string
  priority: 'NORMAL' | 'PRIME'
  /** Nulo = ninguno de sus trabajos se va a hacer. */
  state: OrderState | null
  patientName: string | null
  missingInfo: string | null
  cancellation: { at: string; reason: string } | null
  /** Pesos, de lo que ya tiene precio. */
  total: number
  totalIsFinal: boolean
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID'
  /** Nulo = pagó una parte y VANTIA todavía no ha anotado cuánto. */
  due: number | null
  hasQuoteToAnswer: boolean
}

export interface MyWork {
  id: string
  workType: string
  pieces: number
  teeth: string | null
  color: string | null
  details: string | null
  rejected: boolean
  state: OrderState
  units: number
  /** Pesos por todas las unidades; nulo = todavía no tiene precio. */
  amount: number | null
  /** Lo que costaría, ya con Prime, si acepta la cotización. */
  quote: { amount: number } | null
}

export interface MyOrder extends MyOrderSummary {
  works: MyWork[]
  subtotal: number
  prime: number
  discount: number
  paid: number
  toReturn: number
  payments: { id: string; amount: number; paidOn: string; method: PaymentMethod }[]
  /** Los que VANTIA revisa o no pudo usar; el que ya anotó sale en `payments`. */
  receipts: { id: string; name: string; sentAt: string; rejection: string | null }[]
  patient: { name: string | null; identification: string | null } | null
  observations: string | null
  files: { id: string; position: number; name: string | null }[]
  invoice: { version: number; total: number; issuedAt: string } | null
}

/** Los pagos de todos sus pedidos. */
export interface MyPayments {
  /** `due` nulo = pagó una parte y VANTIA todavía no ha anotado cuánto. */
  owing: { orderId: string; number: string; due: number | null }[]
  payments: (MyOrder['payments'][number] & { orderId: string; number: string })[]
  receipts: { id: string; sentAt: string; orderId: string; number: string }[]
}

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'OTHER'
export const METHOD_LABEL: Record<PaymentMethod, string> = { CASH: 'Efectivo', TRANSFER: 'Transferencia', CARD: 'Tarjeta', OTHER: 'Otro medio' }

const BOGOTA = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' })
/** El día en Colombia, sin importar dónde esté el aparato. */
export const instantDay = (instant: string) => BOGOTA.format(new Date(instant))

/** Lo primero que quiere saber: en qué va. */
export function orderStatus({ cancellation, state }: Pick<MyOrderSummary, 'cancellation' | 'state'>): string {
  if (cancellation) return 'Cancelada'
  return state ? STATE_LABEL[state] : 'No se hace'
}

/** Lo que debe, en una frase corta. */
export function debtLabel({ cancellation, total, totalIsFinal, paymentStatus, due }: MyOrderSummary): string {
  if (cancellation) return ''
  if (paymentStatus === 'PAID') return 'Pagado'
  if (due === null) return 'Pagaste una parte'
  if (due > 0) return `Debes ${money(due)}`
  return total === 0 && !totalIsFinal ? 'Precio por confirmar' : 'Sin saldo por ahora'
}

export const workStatus = ({ rejected, state }: Pick<MyWork, 'rejected' | 'state'>) => (rejected ? 'No se hace' : STATE_LABEL[state])

/** `3 × 100.000 COP = 300.000 COP`, o por qué todavía no hay valor. */
export function workPrice({ rejected, amount, units }: Pick<MyWork, 'rejected' | 'amount' | 'units'>): string {
  if (rejected) return 'No se cobra'
  if (amount === null) return 'Precio por confirmar'
  return units > 1 ? `${units} × ${money(amount / units)} = ${money(amount)}` : money(amount)
}

export const fileLabel = ({ name, position }: MyOrder['files'][number]) => name ?? `Archivo ${position} del formulario`
