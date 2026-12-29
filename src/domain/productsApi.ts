// ===== Catálogo de productos: ficha con una versión por público, precios y qué se guarda (puro) =====
// Una sola ficha por producto (categoría, material y foto) y una versión para doctor, técnico-cliente y público. El
// servidor vuelve a validar todo; aquí se avisa antes de enviar y se calcula qué cambió.
import { fileSize } from './reviewDocsApi'
import { plain } from './search'

/** Público del catálogo. `DENTAL_TECHNICIAN` es el técnico que compra, no el del laboratorio (Edgar). */
export type AudienceApi = 'DOCTOR' | 'DENTAL_TECHNICIAN' | 'PUBLIC'

export const AUDIENCES: { key: AudienceApi; label: string; hint: string; priced: boolean }[] = [
  { key: 'DOCTOR', label: 'Doctor', hint: 'Lo ven los doctores.', priced: true },
  { key: 'DENTAL_TECHNICIAN', label: 'Técnico', hint: 'Lo ven los técnicos que compran.', priced: true },
  { key: 'PUBLIC', label: 'Público', hint: 'Lo ven los pacientes, sin precio.', priced: false },
]

export const PRODUCT_CATEGORY_LABEL = {
  CROWN: 'Coronas',
  VENEER: 'Carillas',
  INLAY: 'Incrustaciones',
  PROVISIONAL: 'Provisionales',
  TITANIUM: 'Componentes de titanio',
  DIAGNOSTIC: 'Diagnóstico digital',
  SERVICE: 'Servicios adicionales',
} as const
export type ProductCategoryApi = keyof typeof PRODUCT_CATEGORY_LABEL

/** Qué se le pregunta al cliente al pedirlo en el catálogo. */
export const PRODUCT_QUESTIONS_LABEL = {
  CROWN: 'Dientes, diente o implante, encía, apoyos y color',
  TOOTH: 'Dientes, apoyos y color',
  PER_TOOTH: 'Dientes y color',
  PROVISIONAL: 'Provisional: dientes, apoyos y sus cuatro colores',
  SUPPORT: 'Es un apoyo adicional: dientes y color',
  GINGIVA: 'Es la encía adicional de las coronas: dientes y color',
  COLOR_SERVICE: 'Es la toma de color: se agenda la cita',
  ASSISTANCE: 'Es la asistencia: se agenda la cita',
  ANODIZING: 'Color del anodizado (barra)',
  ABUTMENT_COLOR: 'Abutment: dientes y uno o dos colores de anodizado',
  ABUTMENT: 'Abutment: información del implante, dientes y scan body',
  TOOTH_SERVICE: 'Servicio por diente: solo los dientes',
  IMPLANT_PARTS: 'Aditamentos: cantidad e información del implante',
  MODEL_PRINT: 'Cantidad de modelos, con STL obligatorio',
  ARTICULATED_MODELS: 'Modelos articulados, con STL obligatorio',
  IMPRESSION_MODELS: 'Cantidad de modelos desde la impresión física',
  MODEL_SCAN: 'Cantidad de modelos e indicaciones',
  PATIENT_SCAN: 'Día del escaneo al paciente',
  QUANTITY: 'Solo la cantidad',
} as const
export type ProductQuestionsApi = keyof typeof PRODUCT_QUESTIONS_LABEL

/** Las de siempre de cada categoría: las mismas que pone el servidor si nadie las elige. */
export const usualQuestions = (category: ProductCategoryApi): ProductQuestionsApi =>
  category === 'CROWN' || category === 'PROVISIONAL' ? category : ['VENEER', 'INLAY'].includes(category) ? 'PER_TOOTH' : 'QUANTITY'

export interface VersionApi {
  name: string
  /** La frase corta de la tarjeta del catálogo. */
  summary: string
  description: string
  note: string | null
  facts: string[]
  active: boolean
  /** Pesos; nulo = «A cotizar». La versión pública no lo trae. */
  price?: number | null
  quoteOnly?: boolean
}

/** Un producto, como lo devuelve `GET /api/products`. */
export interface ProductApi {
  id: string
  category: ProductCategoryApi
  questions: ProductQuestionsApi
  material: string | null
  /** Estrellas del catálogo, de 1 a 5; nulo = no aplica. */
  aestheticLevel: number | null
  hasPhoto: boolean
  versions: Record<AudienceApi, VersionApi | null>
}

/** `★★★★`; vacío si el producto no lleva estrellas. */
export const starsLabel = (level: number | null) => '★'.repeat(level ?? 0)

export type VersionBody = Omit<VersionApi, 'quoteOnly'>

// ---------- Precios ----------

/** `$255.000`. Se arma a mano para que no dependa del idioma del navegador. */
export const formatPrice = (price: number) => '$' + String(price).replace(/\B(?=(\d{3})+$)/g, '.')

const QUOTE = 'A cotizar'

/** Precio de una versión en la lista: «—» si el producto no tiene esa versión. */
export const priceLabel = (v: VersionApi | null) => (!v ? '—' : typeof v.price === 'number' ? formatPrice(v.price) : QUOTE)

/** Lee `255000`, `255.000` o `$ 255.000`. Con centavos, puntos mal puestos o cero devuelve `null`: no se adivina. */
export function parsePrice(text: string): number | null {
  const t = text.replace(/[$\s]/g, '')
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(t)) return null
  return Number(t.replace(/\./g, '')) || null
}

// ---------- Borrador del formulario ----------

export interface VersionDraft {
  active: boolean
  name: string
  summary: string
  description: string
  note: string
  /** Un detalle por línea. */
  facts: string
  price: string
  quoteOnly: boolean
}

export interface ProductDraft {
  category: ProductCategoryApi
  questions: ProductQuestionsApi
  material: string
  /** Valor del selector: vacío = no aplica. */
  aestheticLevel: string
  versions: Record<AudienceApi, VersionDraft>
}

const versionDraft = (v: VersionApi | null): VersionDraft => ({
  active: v?.active ?? false,
  name: v?.name ?? '',
  summary: v?.summary ?? '',
  description: v?.description ?? '',
  note: v?.note ?? '',
  facts: v?.facts.join('\n') ?? '',
  price: typeof v?.price === 'number' ? formatPrice(v.price).slice(1) : '',
  quoteOnly: v?.quoteOnly ?? false,
})

export const toDraft = (p: ProductApi | null): ProductDraft => ({
  category: p?.category ?? 'CROWN',
  questions: p?.questions ?? usualQuestions('CROWN'),
  material: p?.material ?? '',
  aestheticLevel: String(p?.aestheticLevel ?? ''),
  versions: {
    DOCTOR: versionDraft(p?.versions.DOCTOR ?? null),
    DENTAL_TECHNICIAN: versionDraft(p?.versions.DENTAL_TECHNICIAN ?? null),
    PUBLIC: versionDraft(p?.versions.PUBLIC ?? null),
  },
})

const factList = (facts: string) =>
  facts
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean)

/** Versiones que cuentan: las encendidas y las que ya existen (apagarlas también se guarda). */
const relevant = (d: ProductDraft, p: ProductApi | null) => AUDIENCES.filter((a) => d.versions[a.key].active || p?.versions[a.key])

/** Topes del servidor (`products.dto.ts`). */
const MAX = { name: 120, summary: 160, description: 600, note: 200, facts: 8, fact: 80, material: 60 }

export type DraftErrors = Partial<Record<'form' | 'material' | `${AudienceApi}.${'name' | 'price' | 'summary' | 'description' | 'note' | 'facts'}`, string>>

export function draftErrors(d: ProductDraft, p: ProductApi | null): DraftErrors {
  const errors: DraftErrors = {}
  const tooLong = (max: number) => `Máximo ${max} caracteres.`
  const versions = relevant(d, p)
  if (versions.length === 0) errors.form = 'Enciende al menos una versión: doctor, técnico o pública.'
  if (d.material.trim().length > MAX.material) errors.material = tooLong(MAX.material)
  for (const { key, priced } of versions) {
    const v = d.versions[key]
    const name = v.name.trim()
    if (!name) errors[`${key}.name`] = 'Escribe el nombre.'
    else if (name.length > MAX.name) errors[`${key}.name`] = tooLong(MAX.name)
    if (v.summary.trim().length > MAX.summary) errors[`${key}.summary`] = tooLong(MAX.summary)
    if (v.description.trim().length > MAX.description) errors[`${key}.description`] = tooLong(MAX.description)
    if (v.note.trim().length > MAX.note) errors[`${key}.note`] = tooLong(MAX.note)
    const facts = factList(v.facts)
    if (facts.length > MAX.facts || facts.some((f) => f.length > MAX.fact))
      errors[`${key}.facts`] = `Máximo ${MAX.facts} detalles de ${MAX.fact} caracteres cada uno.`
    if (priced && !v.quoteOnly && parsePrice(v.price) === null) errors[`${key}.price`] = 'Escribe el precio en pesos, sin centavos, o marca «A cotizar».'
  }
  return errors
}

// ---------- Qué se envía ----------

const versionBody = (v: VersionDraft, priced: boolean): VersionBody => ({
  name: v.name.trim(),
  summary: v.summary.trim(),
  description: v.description.trim(),
  note: v.note.trim() || null,
  facts: factList(v.facts),
  active: v.active,
  ...(priced ? { price: v.quoteOnly ? null : parsePrice(v.price) } : {}),
})

const productBody = (d: ProductDraft) => ({
  category: d.category,
  questions: d.questions,
  material: d.material.trim() || null,
  aestheticLevel: Number(d.aestheticLevel) || null,
})

export const createBody = (d: ProductDraft) => ({
  ...productBody(d),
  versions: Object.fromEntries(relevant(d, null).map((a) => [a.key, versionBody(d.versions[a.key], a.priced)])) as Partial<Record<AudienceApi, VersionBody>>,
})

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Solo lo que cambió frente al producto guardado: así el historial no se llena de guardados iguales. */
export function pendingChanges(d: ProductDraft, p: ProductApi) {
  const product = productBody(d)
  return {
    product: same(product, { category: p.category, questions: p.questions, material: p.material, aestheticLevel: p.aestheticLevel }) ? null : product,
    versions: relevant(d, p)
      .filter(({ key, priced }) => !p.versions[key] || !same(versionBody(d.versions[key], priced), versionBody(versionDraft(p.versions[key]), priced)))
      .map(({ key, priced }) => ({ audience: key, body: versionBody(d.versions[key], priced) })),
  }
}
export type PendingChanges = ReturnType<typeof pendingChanges>

// ---------- Lista ----------

/** Nombre con el que se reconoce la ficha: el del doctor; si no lo tiene, el del técnico; si no, el público. */
export const productTitle = (p: ProductApi) => AUDIENCES.map((a) => p.versions[a.key]?.name).find(Boolean) ?? 'Producto sin nombre'

export function filterProducts(products: ProductApi[], q: string, category: string) {
  const text = plain(q.trim())
  return products.filter(
    (p) =>
      (!category || p.category === category) && plain([...AUDIENCES.map((a) => p.versions[a.key]?.name), p.material].filter(Boolean).join(' ')).includes(text),
  )
}

// ---------- Historial de precios ----------

export const audienceLabel = (key: unknown) => AUDIENCES.find((a) => a.key === key)?.label ?? String(key)

export const auditedPrice = (price: unknown) => (typeof price === 'number' ? formatPrice(price) : QUOTE)

interface PriceEntry {
  id: string
  occurredAt: string
  actorName: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
}

/** Las entradas `PRODUCT_PRICE_CHANGED` de la bitácora, listas para leer. `before` nulo = precio inicial. */
export const priceHistory = (entries: PriceEntry[]) =>
  entries.map((e) => ({
    id: e.id,
    occurredAt: e.occurredAt,
    actorName: e.actorName,
    audience: audienceLabel(e.after?.audience),
    before: e.before && auditedPrice(e.before.price),
    after: auditedPrice(e.after?.price),
  }))

// ---------- Foto ----------

export const PHOTO_ACCEPT = 'image/png,image/jpeg'
const PHOTO_MAX_BYTES = 5 * 1024 * 1024

export function photoError(file: { type: string; size: number }): string | null {
  if (!PHOTO_ACCEPT.split(',').includes(file.type)) return 'Solo se aceptan fotos PNG o JPG.'
  if (file.size === 0) return 'El archivo está vacío.'
  return file.size > PHOTO_MAX_BYTES ? `La foto pesa ${fileSize(file.size)}; el máximo es 5 MB.` : null
}
