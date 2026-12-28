// ===== Los productos como los ve un cliente (puro) =====

export type Category = 'CROWN' | 'VENEER' | 'INLAY' | 'PROVISIONAL' | 'TITANIUM' | 'SERVICE' | 'DIAGNOSTIC'

export interface CatalogProduct {
  id: string
  category: Category
  material: string | null
  /** Estrellas, de 1 a 5; nulo = no aplica. */
  aestheticLevel: number | null
  hasPhoto: boolean
  name: string
  /** La frase de la tarjeta; la descripción completa va en la ficha. */
  summary: string
  description: string
  note: string | null
  facts: string[]
  /** Pesos; nulo = «A cotizar». A quien no ha entrado no le llega. */
  price?: number | null
  quoteOnly?: boolean
}

/** `255.000 COP`, «A cotizar», o nulo si quien mira no ha entrado. */
export function priceLabel({ price }: Pick<CatalogProduct, 'price'>) {
  if (price === undefined) return null
  // A mano, para que no dependa del idioma del navegador.
  return price === null ? 'A cotizar' : `${String(price).replace(/\B(?=(\d{3})+$)/g, '.')} COP`
}

/** Una foto casi 4:3 llena el recuadro; las demás van completas sobre un fondo difuminado, para no cortarlas. */
export const fillsFrame = (width: number, height: number) => width / height >= 1.3 && width / height <= 1.5
