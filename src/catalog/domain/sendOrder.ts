// ===== Lo que se le envía a VANTIA (puro) =====
import type { WorkAnswers } from '../../shared/questions'
import { shadeLabel } from '../../shared/shades'
import { needsPatientId, type Cart, type CaseMethod, type OrderLine } from './cart'
import { isScan } from './caseFiles'
import type { CatalogProduct } from './products'
import { answersOf, asks, chargesOf, extrasOf, type Answers, type Extras } from './questions'

export interface OrderItem {
  productId: string
  teeth: number[]
  quantity: number
  color: string | null
  /** Lo que respondió y no cabe en dientes ni color. */
  answers: WorkAnswers | null
  /** El precio que vio: si ya no es ese, el servidor no lo recibe. */
  price: number | null
}

/** Un procedimiento del carrito: el trabajo y, aparte, sus apoyos y la toma de color. */
export function itemsOf(product: CatalogProduct, a: Answers, extras: Extras): OrderItem[] {
  return chargesOf(product, a, extras).map(({ productId, units, unitPrice }) => {
    const item = { productId, quantity: units, price: unitPrice, teeth: [], color: null }
    if (productId === product.id) {
      const color = asks(product, 'shade') && a.guide && a.guide !== 'NONE' && a.shade ? shadeLabel(a.guide, a.shade) : null
      return { ...item, teeth: asks(product, 'teeth') ? a.teeth : [], color, answers: answersOf(product, a) }
    }
    // El apoyo lleva los suyos; la toma de color es una para todo el trabajo.
    return { ...item, teeth: extras.supports.some((s) => s.id === productId) ? a.supportTeeth : [], answers: { notes: `Para: ${product.name}` } }
  })
}

/** Cómo llega el caso, en palabras: el laboratorio lo lee en las observaciones. */
function caseNote(method: CaseMethod | null, fileNames: string[]): string | null {
  if (method === 'PHYSICAL') return 'Caso: envía el modelo físico.'
  return method === 'DIGITAL' && !fileNames.some(isScan) ? 'Caso: envía los archivos STL después.' : null
}

export function orderBody(cart: Cart, lines: OrderLine[], products: CatalogProduct[], fileNames: string[], requestKey: string) {
  const { details } = cart
  const extras = extrasOf(products)
  return {
    requestKey,
    items: lines.flatMap((line) => (line.product ? itemsOf(line.product, line.answers, extras) : [])),
    priority: details.priority!,
    paymentMethod: details.paymentMethod!,
    observations: [details.observations.trim(), caseNote(cart.caseMethod, fileNames)].filter(Boolean).join('\n') || null,
    patient: {
      name: details.patientName.trim(),
      // Si quitó el escaneo al paciente, su identificación ya no hace falta y no se envía.
      identification: (needsPatientId(lines) && details.patientId.trim()) || null,
    },
    patientConsent: details.patientConsent,
    accepted: true,
  }
}
export type OrderBody = ReturnType<typeof orderBody>
