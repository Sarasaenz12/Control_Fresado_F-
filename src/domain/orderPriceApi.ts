// ===== Precio de una orden (puro) =====
// El servidor calcula todo; aquí solo se muestra y se valida lo que se escribe. Los tipos reflejan `WorkPrice` y
// `OrderPricing` del backend.
import { statusNoteError } from './orderDetailApi'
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
