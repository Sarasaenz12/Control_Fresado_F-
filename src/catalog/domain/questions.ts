// ===== Qué se le pregunta al cliente en cada producto, qué le falta y cómo se lee (puro) =====
// Las mismas preguntas del formulario de VANTIA. Cuáles lleva cada producto lo decide Camila en su ficha.
import type { CatalogProduct, ProductQuestions } from './products'
import { shadeLabel, type GuideId } from './shades'
import { teethLabel } from './teeth'

export type Mounting = 'TOOTH' | 'IMPLANT' | 'BOTH'
export const MOUNTINGS: { value: Mounting; label: string }[] = [
  { value: 'TOOTH', label: 'Sobre diente' },
  { value: 'IMPLANT', label: 'Sobre implante' },
  { value: 'BOTH', label: 'Ambas' },
]

/** Lo que respondió de un procedimiento. Nulo o vacío = todavía no. */
export interface Answers {
  teeth: number[]
  mounting: Mounting | null
  /** Solo con «Ambas»: cuáles de sus dientes van sobre implante. */
  implantTeeth: number[]
  wantsSupports: boolean | null
  supportQuantity: number | null
  supportTeeth: number[]
  /** El apoyo que eligió, solo cuando no hay uno del mismo material del trabajo (`supportOf`). */
  supportId: string | null
  /** `NONE`: no está seguro o no aplica. */
  guide: GuideId | 'NONE' | null
  shade: string | null
  /** Solo con `NONE`: ¿quiere que VANTIA le tome el color? */
  wantsColorService: boolean | null
  anodizing: string | null
  quantity: number | null
  notes: string
  /** Como lo da el navegador: `2027-01-15T09:00`. */
  date: string
}

export const EMPTY_ANSWERS: Answers = {
  teeth: [],
  mounting: null,
  implantTeeth: [],
  wantsSupports: null,
  supportQuantity: null,
  supportTeeth: [],
  supportId: null,
  guide: null,
  shade: null,
  wantsColorService: null,
  anodizing: null,
  quantity: 1,
  notes: '',
  date: '',
}

export type Topic = 'teeth' | 'mounting' | 'supports' | 'shade' | 'anodizing' | 'quantity' | 'requirements' | 'notes' | 'date'

const TOPICS: Record<ProductQuestions, Topic[]> = {
  CROWN: ['teeth', 'mounting', 'supports', 'shade'],
  TOOTH: ['teeth', 'supports', 'shade'],
  PER_TOOTH: ['teeth', 'shade'],
  SUPPORT: ['teeth', 'shade'],
  COLOR_SERVICE: ['quantity'],
  ANODIZING: ['anodizing', 'quantity'],
  ABUTMENT: ['requirements', 'quantity'],
  MODEL_SCAN: ['quantity', 'notes'],
  PATIENT_SCAN: ['date'],
  QUANTITY: ['quantity'],
}

export const asks = (product: CatalogProduct, topic: Topic) => TOPICS[product.questions].includes(topic)

/** Los productos que se ofrecen dentro de otro. Sin ellos en su lista, esa pregunta no sale. */
export interface Extras {
  supports: CatalogProduct[]
  colorService: CatalogProduct | null
}

export const extrasOf = (products: CatalogProduct[]): Extras => ({
  supports: products.filter((p) => p.questions === 'SUPPORT'),
  colorService: products.find((p) => p.questions === 'COLOR_SERVICE') ?? null,
})

/** El apoyo del mismo material del trabajo («Zirconia de alta translucidez» lleva el de zirconia), o nulo si no hay. */
export function matchingSupport(product: CatalogProduct, extras: Extras): CatalogProduct | null {
  const material = product.material?.toLowerCase() ?? ''
  return extras.supports.find((s) => s.material && material.startsWith(s.material.toLowerCase())) ?? null
}

/** El apoyo que lleva: el de su mismo material o, si no existe, el que eligió. */
const supportOf = (product: CatalogProduct, a: Answers, extras: Extras) =>
  matchingSupport(product, extras) ?? extras.supports.find((p) => p.id === a.supportId) ?? null

export const MAX_QUANTITY = 99
const isQuantity = (n: number | null): n is number => n !== null && Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY

export type Problems = Partial<Record<keyof Answers, string>>

/** Lo que falta para poder pedirlo. */
export function findProblems(product: CatalogProduct, a: Answers, extras: Extras): Problems {
  const problems: Problems = {}
  if (asks(product, 'teeth') && a.teeth.length === 0) problems.teeth = 'Elige al menos un diente.'
  if (asks(product, 'mounting')) {
    if (!a.mounting) problems.mounting = 'Dinos si va sobre diente o sobre implante.'
    else if (a.mounting === 'BOTH') {
      const implants = implantsOf(a).length
      if (implants === 0) problems.implantTeeth = 'Marca cuáles van sobre implante.'
      else if (implants === a.teeth.length) problems.implantTeeth = 'Si todas van sobre implante, elige «Sobre implante».'
    }
  }
  if (asks(product, 'supports') && extras.supports.length > 0) {
    if (a.wantsSupports === null) problems.wantsSupports = 'Dinos si necesitas apoyos adicionales.'
    if (a.wantsSupports) {
      if (!isQuantity(a.supportQuantity)) problems.supportQuantity = 'Escribe cuántos apoyos necesitas.'
      if (a.supportTeeth.length === 0) problems.supportTeeth = 'Elige en qué dientes van los apoyos.'
      else if (isQuantity(a.supportQuantity) && a.supportTeeth.length > a.supportQuantity)
        problems.supportTeeth = `Marcaste ${a.supportTeeth.length} dientes, pero pediste ${units(a.supportQuantity, 'apoyo', 'apoyos')}.`
      if (!supportOf(product, a, extras)) problems.supportId = 'Elige el material de los apoyos.'
    }
  }
  if (asks(product, 'shade')) {
    if (!a.guide) problems.guide = 'Elige tu guía de color.'
    else if (a.guide === 'NONE') {
      if (extras.colorService && a.wantsColorService === null) problems.wantsColorService = 'Dinos si quieres este servicio.'
    } else if (!a.shade) problems.shade = 'Elige el color.'
  }
  if (asks(product, 'anodizing') && !a.anodizing) problems.anodizing = 'Elige el color del anodizado.'
  if (asks(product, 'quantity') && !isQuantity(a.quantity)) problems.quantity = `Escribe cuántos necesitas, de 1 a ${MAX_QUANTITY}.`
  if (asks(product, 'date') && !a.date) problems.date = 'Elige el día que te interesa.'
  return problems
}

/** Si después quitó un diente, deja de contar como implante. */
const implantsOf = (a: Answers) => a.implantTeeth.filter((t) => a.teeth.includes(t))

const units = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** `2027-01-15T09:00` → `15/01/2027, 09:00`. A mano, para que no dependa del idioma del navegador. */
const dateLabel = (date: string) => date.replace(/^(\d+)-(\d+)-(\d+)T(.+)$/, '$3/$2/$1, $4')

/** Lo que pidió, listo para leer. */
export function describe(product: CatalogProduct, a: Answers, extras: Extras): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = []
  const add = (label: string, value: string) => rows.push({ label, value })
  if (asks(product, 'teeth')) add(a.teeth.length === 1 ? 'Diente' : 'Dientes', teethLabel(a.teeth))
  if (asks(product, 'mounting') && a.mounting) {
    const implants = implantsOf(a)
    const onTeeth = a.teeth.filter((t) => !implants.includes(t))
    add(
      'Va',
      a.mounting === 'BOTH'
        ? `Sobre implante: ${teethLabel(implants)} · Sobre diente: ${teethLabel(onTeeth)}`
        : MOUNTINGS.find((m) => m.value === a.mounting)!.label,
    )
  }
  if (asks(product, 'supports') && a.wantsSupports) {
    add(
      'Apoyos',
      [`${units(a.supportQuantity ?? 0, 'apoyo', 'apoyos')} en ${teethLabel(a.supportTeeth)}`, supportOf(product, a, extras)?.material]
        .filter(Boolean)
        .join(' · '),
    )
  }
  if (asks(product, 'shade') && a.guide) {
    if (a.guide !== 'NONE') add('Color', a.shade ? shadeLabel(a.guide, a.shade) : '')
    else add('Color', a.wantsColorService ? 'VANTIA hace la toma de color' : 'Por confirmar con VANTIA')
  }
  if (asks(product, 'anodizing') && a.anodizing) add('Color del anodizado', a.anodizing)
  if (asks(product, 'quantity')) add('Cantidad', String(a.quantity))
  if (asks(product, 'notes') && a.notes.trim()) add('Indicaciones', a.notes.trim())
  if (asks(product, 'date') && a.date) add('Día que te interesa', dateLabel(a.date))
  return rows
}

export interface Charge {
  productId: string
  name: string
  units: number
  /** Pesos; nulo = «A cotizar». */
  unitPrice: number | null
}

/** Lo que se cobra: el trabajo por diente (o por cantidad), los apoyos y la toma de color, cada uno aparte. */
export function chargesOf(product: CatalogProduct, a: Answers, extras: Extras): Charge[] {
  const charge = (p: CatalogProduct, count: number): Charge => ({ productId: p.id, name: p.name, units: count, unitPrice: p.price ?? null })
  const charges = [charge(product, asks(product, 'teeth') ? a.teeth.length : asks(product, 'quantity') ? (a.quantity ?? 1) : 1)]
  const support = asks(product, 'supports') && a.wantsSupports && supportOf(product, a, extras)
  if (support) charges.push(charge(support, a.supportQuantity ?? 0))
  if (asks(product, 'shade') && a.guide === 'NONE' && a.wantsColorService && extras.colorService) charges.push(charge(extras.colorService, 1))
  return charges
}
