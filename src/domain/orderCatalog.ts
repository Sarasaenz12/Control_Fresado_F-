// ===== Procedimientos de una orden, tomados del catálogo de productos (puro) =====
// Los procedimientos son los productos (Sara, 22-dic-2026): cada cliente tiene los de su catálogo, con su nombre.
import type { ClientTypeApi } from './clientsApi'
import { PRODUCT_CATEGORY_LABEL, starsLabel, type ProductApi } from './productsApi'
import type { ProductQuestions } from '../shared/questions'
import { matchesWords, plain } from './search'

export interface CatalogProcedure {
  id: string
  name: string
  material: string | null
  /** Pesos por unidad; null = «A cotizar». */
  price: number | null
  /** Qué se le pregunta al cliente al pedirlo. */
  questions: ProductQuestions
  /** «Coronas · Zirconia · ★★★» */
  summary: string
}

/** Lo que puede pedir ese tipo de cliente: sin las versiones apagadas, por nombre. */
export function catalogProcedures(products: ProductApi[], type: ClientTypeApi): CatalogProcedure[] {
  return products
    .flatMap((p) => {
      const version = p.versions[type]
      if (!version?.active) return []
      return [
        {
          id: p.id,
          name: version.name,
          material: p.material,
          price: version.price ?? null,
          questions: p.questions,
          summary: [PRODUCT_CATEGORY_LABEL[p.category], p.material, starsLabel(p.aestheticLevel)].filter(Boolean).join(' · '),
        },
      ]
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
}

/** Por nombre y material. La categoría no: «corona» traería también cofias y apoyos, que van en Coronas. */
export const filterProcedures = (list: CatalogProcedure[], q: string) => list.filter((p) => matchesWords(`${p.name} ${p.material ?? ''}`, q))

const nameKey = (name: string) => plain(name.trim().replace(/\s+/g, ' '))

/** El producto por su nombre, como lo busca el servidor. */
const findProcedure = (list: CatalogProcedure[], name: string) => list.find((p) => nameKey(p.name) === nameKey(name))

/** El precio de hoy; null = no está en el catálogo o no tiene precio fijo. */
export const catalogPrice = (list: CatalogProcedure[], name: string) => findProcedure(list, name)?.price ?? null

/** Qué se pregunta de ese trabajo; undefined = no se sabe (no está en el catálogo o todavía no carga). */
export const questionsFor = (list: CatalogProcedure[] | undefined, name: string) => list && findProcedure(list, name)?.questions
