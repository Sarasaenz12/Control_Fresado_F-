// ===== El carrito: los procedimientos de un pedido, en qué va cada uno y cuánto suma (puro) =====
import { EMPTY_DETAILS, findDetailProblems, findPatientProblems, PRIME_PERCENT, type OrderDetails, type Priority } from './details'
import type { CatalogProduct, ProductQuestions } from './products'
import { asks, chargesOf, EMPTY_ANSWERS, extrasOf, findProblems, type Answers } from './questions'
import type { ImplantInfo } from '../../shared/questions'

export interface CartLine {
  id: string
  productId: string
  answers: Answers
  /** Ya pasó por sus preguntas: una cantidad que nadie miró no cuenta como respondida. */
  reviewed: boolean
}

/** Cómo llega el caso al laboratorio. `BOTH`: STL y modelo. `NONE`: ese servicio no parte de un caso. */
export type CaseMethod = 'DIGITAL' | 'PHYSICAL' | 'BOTH' | 'NONE'
/** Para qué son los STL: VANTIA diseña con ellos, o ya traen el diseño listo para fresar. */
export type ScanUse = 'DESIGN' | 'MILLING'

export interface Cart {
  /** Correo de quien lo armó; nulo = todavía no ha entrado. */
  owner: string | null
  lines: CartLine[]
  caseMethod: CaseMethod | null
  /** Solo con `DIGITAL`. */
  scanUse: ScanUse | null
  details: OrderDetails
  /** Identifica el envío. Cualquier cambio la borra: lo cambiado es otro pedido. */
  requestKey: string | null
}

export const EMPTY_CART: Cart = { owner: null, lines: [], caseMethod: null, scanUse: null, details: EMPTY_DETAILS, requestKey: null }

export const newLine = (id: string, productId: string): CartLine => ({ id, productId, answers: EMPTY_ANSWERS, reviewed: false })

/** Al quitar uno desde el producto sale el último sin responder; si todos tienen respuestas, el último. */
export function lineToRemove(lines: CartLine[], productId: string): CartLine | undefined {
  const same = lines.filter((l) => l.productId === productId)
  return same.filter((l) => !l.reviewed).at(-1) ?? same.at(-1)
}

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

const SCANNED_BY_VANTIA: ProductQuestions[] = ['MODEL_SCAN', 'PATIENT_SCAN', 'IMPRESSION_MODELS']
/** Lo que VANTIA escanea (el paciente, un modelo o una impresión) no necesita archivos ni modelo aparte. */
export const needsCase = (lines: OrderLine[]) => lines.some(({ product }) => product && !SCANNED_BY_VANTIA.includes(product.questions))

const SERVICES: CatalogProduct['category'][] = ['SERVICE', 'TITANIUM']
/** Servicios que no se fabrican desde un caso (toma de color, asistencia, anodizado): pueden ir sin STL ni modelo. */
const canSkipCase = (products: CatalogProduct[]) =>
  products.every((p) => SCANNED_BY_VANTIA.includes(p.questions) || (SERVICES.includes(p.category) && !asks(p, 'implantInfo')))

/** Cómo puede llegar ese caso: lo que se imprime y la información digital exigen STL; la análoga, el modelo. */
export function caseMethods(lines: OrderLine[]): CaseMethod[] {
  const infoBy = (info: ImplantInfo) => lines.some(({ product, answers }) => product && asks(product, 'implantInfo') && answers.implantInfo === info)
  const products = lines.flatMap(({ product }) => product ?? [])
  const scans = infoBy('DIGITAL') || products.some((p) => asks(p, 'scans'))
  const model = infoBy('ANALOG')
  if (scans && model) return ['BOTH']
  if (scans) return ['DIGITAL', 'BOTH']
  if (model) return ['PHYSICAL', 'BOTH']
  return ['DIGITAL', 'PHYSICAL', 'BOTH', ...(canSkipCase(products) ? ['NONE' as const] : [])]
}

/** Un servicio no se fresa: solo de los trabajos en dientes se pregunta para qué son los STL. */
export const asksScanUse = ({ caseMethod }: Pick<Cart, 'caseMethod'>, lines: OrderLine[]) =>
  caseMethod === 'DIGITAL' && lines.some(({ product }) => product && !['DIAGNOSTIC', ...SERVICES].includes(product.category))

/** Lo que falta del caso. Los STL no se dejan para después: el pedido pasa a producción apenas llega. */
export function caseProblem(cart: Pick<Cart, 'caseMethod' | 'scanUse'>, lines: OrderLine[], hasScans: boolean): 'METHOD' | 'USE' | 'SCANS' | null {
  if (!needsCase(lines)) return null
  const method = cart.caseMethod
  if (!method || !caseMethods(lines).includes(method)) return 'METHOD'
  if (asksScanUse(cart, lines) && !cart.scanUse) return 'USE'
  return (method === 'DIGITAL' || method === 'BOTH') && !hasScans ? 'SCANS' : null
}

/** El escaneo al paciente se agenda con su documento. */
export const needsPatientId = (lines: OrderLine[]) => lines.some(({ product }) => product?.questions === 'PATIENT_SCAN')

export type OrderStep = { page: 'patient' } | { page: 'procedure'; lineId: string } | { page: 'case' } | { page: 'details' } | { page: 'summary' }

/** Lo primero que falta: el paciente, el siguiente procedimiento sin responder, luego los archivos, los últimos datos y al final el resumen. */
export function nextStep(cart: Cart, lines: OrderLine[], hasScans: boolean): OrderStep {
  if (Object.keys(findPatientProblems(cart.details, needsPatientId(lines))).length > 0) return { page: 'patient' }
  const pending = lines.find((line) => line.product && !line.ready)
  if (pending) return { page: 'procedure', lineId: pending.id }
  if (caseProblem(cart, lines, hasScans)) return { page: 'case' }
  return { page: Object.keys(findDetailProblems(cart.details)).length > 0 ? 'details' : 'summary' }
}

/**
 * A dónde lleva «Continuar»: el paciente, cada procedimiento en su orden (también los ya respondidos), los archivos, los
 * últimos datos y el resumen. Si ya está todo, solo se vino a cambiar algo y vuelve al resumen.
 */
export function stepAfter(current: OrderStep, cart: Cart, lines: OrderLine[], hasScans: boolean): OrderStep {
  if (nextStep(cart, lines, hasScans).page === 'summary') return { page: 'summary' }
  const steps: OrderStep[] = [
    { page: 'patient' },
    ...lines.filter((line) => line.product).map((line) => ({ page: 'procedure' as const, lineId: line.id })),
    ...(needsCase(lines) ? [{ page: 'case' as const }] : []),
    { page: 'details' },
    { page: 'summary' },
  ]
  const key = (step: OrderStep) => (step.page === 'procedure' ? step.lineId : step.page)
  return steps[steps.findIndex((step) => key(step) === key(current)) + 1] ?? { page: 'summary' }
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
