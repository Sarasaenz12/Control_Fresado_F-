// ===== El carrito: los procedimientos de un pedido, en qué va cada uno y cuánto suma (puro) =====
import { EMPTY_DETAILS, findDetailProblems, findPatientProblems, PRIME_PERCENT, type OrderDetails, type Priority } from './details'
import type { CatalogProduct } from './products'
import { chargesOf, EMPTY_ANSWERS, extrasOf, findProblems, type Answers } from './questions'

export interface CartLine {
  id: string
  productId: string
  answers: Answers
  /** Ya pasó por sus preguntas: una cantidad que nadie miró no cuenta como respondida. */
  reviewed: boolean
}

/** Cómo llega el caso al laboratorio. */
export type CaseMethod = 'DIGITAL' | 'PHYSICAL'

export interface Cart {
  /** Correo de quien lo armó; nulo = todavía no ha entrado. */
  owner: string | null
  lines: CartLine[]
  caseMethod: CaseMethod | null
  details: OrderDetails
  /** Identifica el envío. Cualquier cambio la borra: lo cambiado es otro pedido. */
  requestKey: string | null
}

export const EMPTY_CART: Cart = { owner: null, lines: [], caseMethod: null, details: EMPTY_DETAILS, requestKey: null }

export const newLine = (id: string, productId: string): CartLine => ({ id, productId, answers: EMPTY_ANSWERS, reviewed: false })

/**
 * El carrito para quien está mirando (`null` = no ha entrado). Al entrar se queda con lo que llevaba; el de otra persona, o
 * el de quien ya cerró su sesión, no se muestra.
 */
export const cartFor = (cart: Cart, email: string | null): Cart =>
  cart.owner && cart.owner !== email ? { ...EMPTY_CART, owner: email } : { ...cart, owner: email }

export interface OrderLine extends CartLine {
  /** Nulo: ya no está en su catálogo. */
  product: CatalogProduct | null
  /** Tiene todo lo que hay que saber. */
  ready: boolean
}

export function orderLines(cart: Cart, products: CatalogProduct[]): OrderLine[] {
  const extras = extrasOf(products)
  return cart.lines.map((line) => {
    const product = products.find((p) => p.id === line.productId) ?? null
    return { ...line, product, ready: line.reviewed && product !== null && Object.keys(findProblems(product, line.answers, extras)).length === 0 }
  })
}

/** Un escáner no necesita archivos ni modelo aparte: lo coordina VANTIA. */
export const needsCase = (lines: OrderLine[]) => lines.some(({ product }) => product && !['MODEL_SCAN', 'PATIENT_SCAN'].includes(product.questions))

/** El escaneo al paciente se agenda con su documento. */
export const needsPatientId = (lines: OrderLine[]) => lines.some(({ product }) => product?.questions === 'PATIENT_SCAN')

export type OrderStep = { page: 'patient' } | { page: 'procedure'; lineId: string } | { page: 'case' } | { page: 'details' } | { page: 'summary' }

/** Lo primero que falta: el paciente, el siguiente procedimiento sin responder, luego los archivos, los últimos datos y al final el resumen. */
export function nextStep(cart: Cart, lines: OrderLine[]): OrderStep {
  if (Object.keys(findPatientProblems(cart.details, needsPatientId(lines))).length > 0) return { page: 'patient' }
  const pending = lines.find((line) => line.product && !line.ready)
  if (pending) return { page: 'procedure', lineId: pending.id }
  if (needsCase(lines) && !cart.caseMethod) return { page: 'case' }
  return { page: Object.keys(findDetailProblems(cart.details)).length > 0 ? 'details' : 'summary' }
}

/** Suma del pedido. `toQuote`: hay algo «A cotizar», que no suma, y el total puede cambiar. */
export function cartTotal(lines: OrderLine[], products: CatalogProduct[], priority: Priority | null = null) {
  const extras = extrasOf(products)
  const charges = lines.flatMap((line) => (line.product ? chargesOf(line.product, line.answers, extras) : []))
  const works = charges.reduce((sum, c) => sum + (c.unitPrice ?? 0) * c.units, 0)
  const prime = priority === 'PRIME' ? Math.round((works * PRIME_PERCENT) / 100) : 0
  return {
    prime,
    total: works + prime,
    toQuote: charges.some((c) => c.unitPrice === null),
  }
}
