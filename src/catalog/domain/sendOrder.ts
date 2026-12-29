// ===== Lo que se le envía a VANTIA (puro) =====
import { asksColor, type WorkAnswers } from '../../shared/questions'
import { shadeLabel } from '../../shared/shades'
import { asksScanUse, needsCase, needsPatientId, type Cart, type OrderLine } from './cart'
import type { CatalogProduct } from './products'
import { answersOf, asks, chargesOf, extrasOf, splitByColors, type Answers, type Extras } from './questions'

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

/** Un procedimiento del carrito: el trabajo (dos, si unos van de un color y otros de dos) y, aparte, la encía, sus apoyos y la toma de color. */
export const itemsOf = (product: CatalogProduct, answers: Answers, extras: Extras): OrderItem[] =>
  splitByColors(product, answers).flatMap((part) => itemsOfPart(product, part, extras))

function itemsOfPart(product: CatalogProduct, a: Answers, extras: Extras): OrderItem[] {
  return chargesOf(product, a, extras).map(({ productId, units, unitPrice, teeth, waitsForDesign }) => {
    const item = { productId, quantity: units, price: unitPrice, teeth, color: null }
    if (productId === product.id) {
      const color = asksColor(product.questions) && a.guide && a.guide !== 'NONE' && a.shade ? shadeLabel(a.guide, a.shade) : null
      return { ...item, teeth: asks(product, 'teeth') ? a.teeth : [], color, answers: answersOf(product, a) }
    }
    return { ...item, answers: { notes: `Para: ${product.name}`, ...(waitsForDesign && { waitsForDesign }) } }
  })
}

export function orderBody(cart: Cart, lines: OrderLine[], products: CatalogProduct[], requestKey: string) {
  const { details } = cart
  const extras = extrasOf(products)
  return {
    requestKey,
    items: lines.flatMap((line) => (line.product ? itemsOf(line.product, line.answers, extras) : [])),
    priority: details.priority!,
    paymentMethod: details.paymentMethod!,
    observations: details.observations.trim() || null,
    // El modelo físico llega aparte: el servidor se lo recuerda al cliente y se lo dice al laboratorio.
    pendingCase: needsCase(lines) && (cart.caseMethod === 'PHYSICAL' || cart.caseMethod === 'BOTH') ? ('MODEL' as const) : null,
    scanUse: asksScanUse(cart, lines) ? cart.scanUse : null,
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
