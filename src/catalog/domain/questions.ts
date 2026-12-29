// ===== Qué se le pregunta al cliente en cada producto, qué le falta y cómo se lee (puro) =====
// Las mismas preguntas del formulario de VANTIA. Cuáles lleva cada producto lo decide Camila en su ficha.
import { asksAbout, asksColor, MOUNTINGS, type ImplantInfo, type Mounting, type Topic, type WorkAnswers } from '../../shared/questions'
import { shadeLabel, type GuideId } from '../../shared/shades'
import { teethLabel } from '../../shared/teeth'
import type { CatalogProduct } from './products'

/** Encía adicional o apoyos: también puede esperar a que VANTIA lo defina en el diseño, y entonces queda a cotizar. */
export type Need = 'NO' | 'YES' | 'DESIGN'

/** Lo que respondió de un procedimiento. Nulo o vacío = todavía no. */
export interface Answers {
  teeth: number[]
  mounting: Mounting | null
  /** Solo con «Ambas»: cuáles de sus dientes van sobre implante. */
  implantTeeth: number[]
  gingiva: Need | null
  gingivaTeeth: number[]
  supports: Need | null
  supportQuantity: number | null
  supportTeeth: number[]
  /** `NONE`: no está seguro o no aplica. */
  guide: GuideId | 'NONE' | null
  shade: string | null
  /** Solo con `NONE`: ¿quiere que VANTIA le tome el color? */
  wantsColorService: boolean | null
  /** ¿El abutment lleva dos colores? */
  bicolor: boolean | null
  anodizing: string | null
  secondAnodizing: string | null
  implantInfo: ImplantInfo | null
  scanBody: string
  /** Solo con información análoga: ¿quiere la asistencia? */
  wantsAssistance: boolean | null
  quantity: number | null
  notes: string
  /** Como lo da el navegador: `2027-01-15T09:00`. */
  date: string
}

export const EMPTY_ANSWERS: Answers = {
  teeth: [],
  mounting: null,
  implantTeeth: [],
  gingiva: null,
  gingivaTeeth: [],
  supports: null,
  supportQuantity: null,
  supportTeeth: [],
  guide: null,
  shade: null,
  wantsColorService: null,
  bicolor: null,
  anodizing: null,
  secondAnodizing: null,
  implantInfo: null,
  scanBody: '',
  wantsAssistance: null,
  quantity: 1,
  notes: '',
  date: '',
}

export const asks = (product: CatalogProduct, topic: Topic) => asksAbout(product.questions, topic)

/** Los productos que se ofrecen dentro de otro. Sin ellos en su lista, esa pregunta no sale. */
export interface Extras {
  supports: CatalogProduct[]
  gingiva: CatalogProduct | null
  colorService: CatalogProduct | null
  assistance: CatalogProduct | null
}

export const extrasOf = (products: CatalogProduct[]): Extras => ({
  supports: products.filter((p) => p.questions === 'SUPPORT'),
  gingiva: products.find((p) => p.questions === 'GINGIVA') ?? null,
  colorService: products.find((p) => p.questions === 'COLOR_SERVICE') ?? null,
  assistance: products.find((p) => p.questions === 'ASSISTANCE') ?? null,
})

/**
 * El apoyo que se ofrece con ese trabajo: el de su mismo material («Zirconia de alta translucidez» lleva el de zirconia).
 * Nulo si el trabajo no los lleva o no hay de su material (resina, feldespato): no se ofrecen.
 */
export function matchingSupport(product: CatalogProduct, extras: Extras): CatalogProduct | null {
  if (!asks(product, 'supports')) return null
  const material = product.material?.toLowerCase() ?? ''
  return extras.supports.find((s) => s.material && material.startsWith(s.material.toLowerCase())) ?? null
}

/** La encía adicional que se cobra con ese trabajo; nulo = no se ofrece. */
export const matchingGingiva = (product: CatalogProduct, extras: Extras) => (asks(product, 'gingiva') ? extras.gingiva : null)

/** La asistencia que se ofrece si no tiene la información digital del implante; nulo = no se ofrece. */
export const matchingAssistance = (product: CatalogProduct, a: Answers, extras: Extras) =>
  asks(product, 'assistance') && a.implantInfo === 'ANALOG' ? extras.assistance : null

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
  if (matchingGingiva(product, extras)) {
    if (!a.gingiva) problems.gingiva = 'Dinos si tu trabajo requiere encía adicional.'
    else if (a.gingiva === 'YES' && a.gingivaTeeth.length === 0) problems.gingivaTeeth = 'Elige en qué dientes va la encía.'
  }
  if (matchingSupport(product, extras)) {
    if (!a.supports) problems.supports = 'Dinos si necesitas apoyos adicionales.'
    if (a.supports === 'YES') {
      if (!isQuantity(a.supportQuantity)) problems.supportQuantity = 'Escribe cuántos apoyos necesitas.'
      if (a.supportTeeth.length === 0) problems.supportTeeth = 'Elige en qué dientes van los apoyos.'
      else if (isQuantity(a.supportQuantity) && a.supportTeeth.length > a.supportQuantity)
        problems.supportTeeth = `Marcaste ${a.supportTeeth.length} dientes, pero pediste ${units(a.supportQuantity, 'apoyo', 'apoyos')}.`
    }
  }
  if (asks(product, 'shade')) {
    if (!a.guide) problems.guide = 'Elige tu guía de color.'
    else if (a.guide === 'NONE') {
      if (extras.colorService && a.wantsColorService === null) problems.wantsColorService = 'Dinos si quieres este servicio.'
    } else if (!a.shade) problems.shade = 'Elige el color.'
  }
  if (asks(product, 'fewShades') && a.guide !== 'NONE' && !a.shade) problems.shade = 'Elige el color.'
  if (asks(product, 'bicolor') && a.bicolor === null) problems.bicolor = 'Dinos si van de un color o de dos.'
  if (asks(product, 'anodizing') && !a.anodizing) problems.anodizing = 'Elige el color del anodizado.'
  if (isBicolor(product, a)) {
    if (!a.secondAnodizing) problems.secondAnodizing = 'Elige el segundo color.'
    else if (a.secondAnodizing === a.anodizing) problems.secondAnodizing = 'Elige dos colores distintos.'
  }
  if (asks(product, 'implantInfo') && !a.implantInfo) problems.implantInfo = 'Dinos cómo nos compartes la información del implante.'
  if (matchingAssistance(product, a, extras) && a.wantsAssistance === null) problems.wantsAssistance = 'Dinos si necesitas asistencia.'
  if (asks(product, 'quantity') && !isQuantity(a.quantity)) problems.quantity = `Escribe cuántos necesitas, de 1 a ${MAX_QUANTITY}.`
  if (asks(product, 'date') && !a.date) problems.date = 'Elige el día que te interesa.'
  return problems
}

const isBicolor = (product: CatalogProduct, a: Answers) => asks(product, 'bicolor') && a.bicolor === true

/** Si después quitó un diente, deja de contar como implante. */
const implantsOf = (a: Answers) => a.implantTeeth.filter((t) => a.teeth.includes(t))

const units = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** `2027-01-15T09:00` → `15/01/2027, 09:00`. A mano, para que no dependa del idioma del navegador. */
const dateLabel = (date: string) => date.replace(/^(\d+)-(\d+)-(\d+)T(.+)$/, '$3/$2/$1, $4')

/** `2026-12-31` → `31/12/2026`. */
export const dayLabel = (day: string) => day.split('-').reverse().join('/')

/** Sobre qué va, en una frase; nulo = todavía no lo dice. */
function mountingText(a: Answers): string | null {
  if (a.mounting !== 'BOTH') return MOUNTINGS.find((m) => m.value === a.mounting)?.label ?? null
  const implants = implantsOf(a)
  const onTeeth = a.teeth.filter((t) => !implants.includes(t))
  return `Sobre implante: ${teethLabel(implants)} · Sobre diente: ${teethLabel(onTeeth)}`
}

/** Lo que el laboratorio tiene que saber y no cabe en dientes ni color; nulo = nada. */
export function answersOf(product: CatalogProduct, a: Answers): WorkAnswers | null {
  const answers: WorkAnswers = {
    ...(asks(product, 'mounting') && a.mounting && { mounting: a.mounting }),
    ...(asks(product, 'mounting') && a.mounting === 'BOTH' && { implantTeeth: implantsOf(a) }),
    ...(asksColor(product.questions) &&
      a.guide === 'NONE' && { colorPending: asks(product, 'shade') && a.wantsColorService ? ('VANTIA' as const) : ('CLIENT' as const) }),
    ...(asks(product, 'anodizing') && a.anodizing && { anodizing: a.anodizing }),
    ...(isBicolor(product, a) && a.secondAnodizing && { secondAnodizing: a.secondAnodizing }),
    ...(asks(product, 'implantInfo') && a.implantInfo && { implantInfo: a.implantInfo }),
    ...(asks(product, 'scanBody') && a.scanBody.trim() && { scanBody: a.scanBody.trim() }),
    ...(asks(product, 'date') && a.date && { preferredDate: a.date }),
    ...(asks(product, 'notes') && a.notes.trim() && { notes: a.notes.trim() }),
  }
  return Object.keys(answers).length ? answers : null
}

const needText = (need: Need, chosen: string) => ({ NO: 'No', YES: chosen, DESIGN: 'Esperar el diseño' })[need]

/** Lo que pidió, listo para leer. */
export function describe(product: CatalogProduct, a: Answers, extras: Extras): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = []
  const add = (label: string, value: string) => rows.push({ label, value })
  if (asks(product, 'teeth')) add(a.teeth.length === 1 ? 'Diente' : 'Dientes', teethLabel(a.teeth))
  const mounting = asks(product, 'mounting') && mountingText(a)
  if (mounting) add('Va', mounting)
  const support = matchingSupport(product, extras)
  if (matchingGingiva(product, extras) && a.gingiva) add('Encía adicional', needText(a.gingiva, `En ${teethLabel(a.gingivaTeeth)}`))
  if (support && a.supports) {
    const chosen = `${units(a.supportQuantity ?? 0, 'apoyo', 'apoyos')} en ${teethLabel(a.supportTeeth)}`
    add('Apoyos', needText(a.supports, [chosen, support.material].filter(Boolean).join(' · ')))
  }
  if (asksColor(product.questions) && a.guide) {
    if (a.guide !== 'NONE') add('Color', a.shade ? shadeLabel(a.guide, a.shade) : '')
    else add('Color', asks(product, 'shade') && a.wantsColorService ? 'VANTIA hace la toma de color' : 'Por confirmar con VANTIA')
  }
  if (asks(product, 'anodizing') && a.anodizing) {
    const second = isBicolor(product, a) && a.secondAnodizing
    add(second ? 'Colores del anodizado' : 'Color del anodizado', [a.anodizing, second].filter(Boolean).join(' y '))
  }
  if (asks(product, 'quantity')) add('Cantidad', String(a.quantity))
  if (asks(product, 'implantInfo') && a.implantInfo) add('Implante', a.implantInfo === 'DIGITAL' ? 'Información digital' : 'Información análoga')
  if (asks(product, 'scanBody') && a.scanBody.trim()) add('Scan body', a.scanBody.trim())
  if (matchingAssistance(product, a, extras) && a.wantsAssistance !== null) add('Asistencia', a.wantsAssistance ? 'Sí' : 'No')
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
  /** Los del extra; el trabajo ya tiene los suyos. */
  teeth: number[]
  waitsForDesign: boolean
}

/**
 * Lo que se cobra: el trabajo por diente (o por cantidad; si es bicolor, una vez por color) y, cada uno aparte, la encía
 * adicional, los apoyos, la toma de color y la asistencia.
 */
export function chargesOf(product: CatalogProduct, a: Answers, extras: Extras): Charge[] {
  const charge = (p: CatalogProduct, count: number, teeth: number[] = []): Charge => ({
    productId: p.id,
    name: p.name,
    units: count,
    unitPrice: p.price ?? null,
    teeth,
    waitsForDesign: false,
  })
  /** Todavía no se sabe cuántos van: no se suma. */
  const byDesign = (p: CatalogProduct): Charge => ({ ...charge(p, 1), unitPrice: null, waitsForDesign: true })
  const count = asks(product, 'teeth') ? a.teeth.length : asks(product, 'quantity') ? (a.quantity ?? 1) : 1
  const charges = [charge(product, isBicolor(product, a) ? count * 2 : count)]
  const gingiva = matchingGingiva(product, extras)
  if (gingiva && a.gingiva === 'YES') charges.push(charge(gingiva, a.gingivaTeeth.length, a.gingivaTeeth))
  if (gingiva && a.gingiva === 'DESIGN') charges.push(byDesign(gingiva))
  const support = matchingSupport(product, extras)
  if (support && a.supports === 'YES') charges.push(charge(support, a.supportQuantity ?? 0, a.supportTeeth))
  if (support && a.supports === 'DESIGN') charges.push(byDesign(support))
  if (asks(product, 'shade') && a.guide === 'NONE' && a.wantsColorService && extras.colorService) charges.push(charge(extras.colorService, 1))
  const assistance = matchingAssistance(product, a, extras)
  if (assistance && a.wantsAssistance) charges.push(charge(assistance, 1))
  return charges
}
