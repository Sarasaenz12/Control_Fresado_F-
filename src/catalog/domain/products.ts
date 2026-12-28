// ===== Los productos como los ve un cliente (puro) =====

export const CATEGORY_LABEL = {
  CROWN: 'Coronas',
  VENEER: 'Carillas',
  INLAY: 'Incrustaciones',
  PROVISIONAL: 'Provisionales',
  SERVICE: 'Servicios',
} as const
export type Category = keyof typeof CATEGORY_LABEL

/** Los mismos nombres de los catálogos de hoy. */
export const AESTHETIC_LABEL: Record<number, string> = {
  1: 'Máxima resistencia',
  2: 'Mayor resistencia',
  3: 'Estética y resistencia equilibradas',
  4: 'Alta estética',
  5: 'Máxima estética',
}

export interface CatalogProduct {
  id: string
  category: Category
  material: string | null
  /** Estrellas, de 1 a 5; nulo = no aplica. */
  aestheticLevel: number | null
  hasPhoto: boolean
  name: string
  description: string
  note: string | null
  facts: string[]
  /** Pesos; nulo = «A cotizar». A quien no ha entrado no le llega. */
  price?: number | null
  quoteOnly?: boolean
}

export interface ProductFilter {
  q: string
  /** Nulo = todas. */
  category: Category | null
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function filterProducts(products: CatalogProduct[], { q, category }: ProductFilter) {
  const words = plain(q).split(/\s+/).filter(Boolean)
  return products.filter((p) => {
    if (category && p.category !== category) return false
    const text = plain([p.name, p.material, CATEGORY_LABEL[p.category]].join(' '))
    return words.every((word) => text.includes(word))
  })
}

/** Las categorías que tienen productos, en el orden del catálogo. */
export const categoryCounts = (products: CatalogProduct[]) =>
  (Object.keys(CATEGORY_LABEL) as Category[])
    .map((category) => ({ category, count: products.filter((p) => p.category === category).length }))
    .filter(({ count }) => count > 0)

/** `$255.000`, «A cotizar», o nulo si quien mira no ha entrado. */
export function priceLabel({ price }: Pick<CatalogProduct, 'price'>) {
  if (price === undefined) return null
  return price === null ? 'A cotizar' : `$${price.toLocaleString('es-CO')}`
}
