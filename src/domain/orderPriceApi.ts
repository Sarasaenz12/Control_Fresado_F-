// ===== Precio de una orden (puro) =====
// El servidor calcula todo; aquí solo se muestra y se valida lo que se escribe. Los tipos reflejan `WorkPrice` y
// `OrderPricing` del backend.
import { statusNoteError } from './orderDetailApi'
import { catalogPrice, type CatalogProcedure } from './orderCatalog'
import type { ProcedureDraft } from './manualOrderApi'
import type { ClientTypeApi } from './clientsApi'
import type { OrderPriorityApi } from './orderListApi'
import { formatPrice, parsePrice } from './productsApi'

export interface WorkPriceApi {
  /** `NO_PRICE`: orden anterior a los precios; no se inventa ninguno. */
  status: 'PRICED' | 'TO_QUOTE' | 'NO_PRICE'
  /** Cantidad que se cobra: los dientes o, si la orden no los dice, las piezas; o la corregida a mano. */
  units: number
  unitPrice: number | null
  amount: number | null
}

export interface OrderPricingApi {
  subtotal: number
  prime: number
  discount: { amount: number; reason: string } | null
  total: number
  toQuote: number
  unpriced: number
}

export const workPriceText = (p: WorkPriceApi) => {
  if (p.unitPrice === null) return p.status === 'TO_QUOTE' ? 'A cotizar' : 'Sin precio'
  return `${p.units} × ${formatPrice(p.unitPrice)} = ${formatPrice(p.units * p.unitPrice)}`
}

const works = (n: number) => `${n} ${n === 1 ? 'trabajo' : 'trabajos'}`

/** Por qué el total todavía no es el definitivo; null = está completo. */
export function pricingNotice({ toQuote, unpriced }: OrderPricingApi): string | null {
  const parts = [
    toQuote > 0 &&
      `${works(toQuote)} ${toQuote === 1 ? 'espera' : 'esperan'} cotización y no ${toQuote === 1 ? 'está sumado' : 'están sumados'}: el total puede cambiar.`,
    unpriced > 0 && `${works(unpriced)} no ${unpriced === 1 ? 'tiene precio y no está sumado' : 'tienen precio y no están sumados'}.`,
  ].filter(Boolean)
  return parts.length ? parts.join(' ') : null
}

// ---------- Mientras se escribe la orden ----------
// Adelanta la misma cuenta del servidor (`order-price.ts`), que es quien la guarda.

const PRIME_PERCENT = 30

/** Dientes distintos escritos o, si no los dice, las piezas. */
const draftUnits = ({ teeth, pieces }: ProcedureDraft) => new Set(teeth.match(/\d{2}/g)).size || unitsValue(pieces)

/** Lo que costará un trabajo con el catálogo de hoy; null = todavía falta el procedimiento o la cantidad. */
export function estimateWork(draft: ProcedureDraft, catalog: CatalogProcedure[]): WorkPriceApi | null {
  const units = draftUnits(draft)
  if (!draft.workType.trim() || units === null) return null
  const unitPrice = catalogPrice(catalog, draft.workType)
  return unitPrice === null ? { status: 'TO_QUOTE', units, unitPrice, amount: null } : { status: 'PRICED', units, unitPrice, amount: units * unitPrice }
}

export function estimateOrder(works: (WorkPriceApi | null)[], priority: OrderPriorityApi): OrderPricingApi {
  const subtotal = works.reduce((sum, w) => sum + (w?.amount ?? 0), 0)
  const prime = priority === 'PRIME' ? Math.round((subtotal * PRIME_PERCENT) / 100) : 0
  return { subtotal, prime, discount: null, total: subtotal + prime, toQuote: works.filter((w) => w?.status === 'TO_QUOTE').length, unpriced: 0 }
}

/** De qué lista son los precios de una orden: la de su cliente o, sin ficha, la de la letra del número. */
export function priceListOf(number: string, clientType?: ClientTypeApi): ClientTypeApi | undefined {
  if (clientType) return clientType
  if (number.startsWith('D')) return 'DOCTOR'
  return number.startsWith('T') ? 'DENTAL_TECHNICIAN' : undefined
}

/** Cantidad a cobrar: entero de 1 a 999, como lo valida el servidor. */
export function unitsValue(raw: string): number | null {
  const n = Number(raw.trim())
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : null
}

export interface DiscountBody {
  amount: number
  reason: string
}
export type DiscountErrors = Partial<Record<keyof DiscountBody, string>>

export function discountBody(
  rawAmount: string,
  reason: string,
  { subtotal, prime }: OrderPricingApi,
): { ok: true; body: DiscountBody } | { ok: false; errors: DiscountErrors } {
  const amount = parsePrice(rawAmount)
  const max = subtotal + prime
  const errors: DiscountErrors = {}
  if (amount === null) errors.amount = 'Escribe el valor en pesos, sin centavos.'
  else if (amount > max) errors.amount = `No puede ser mayor que ${formatPrice(max)}.`
  const reasonError = statusNoteError(reason)
  if (reasonError) errors.reason = reasonError
  return amount === null || Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, body: { amount, reason: reason.trim() } }
}
