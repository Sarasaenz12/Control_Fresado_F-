// ===== Los productos como los ve un cliente (puro) =====

export type Category = 'CROWN' | 'VENEER' | 'INLAY' | 'PROVISIONAL' | 'TITANIUM' | 'SERVICE' | 'DIAGNOSTIC'

/** Qué se le pregunta al pedirlo (`questions.ts`). */
export type ProductQuestions =
  'CROWN' | 'TOOTH' | 'PER_TOOTH' | 'SUPPORT' | 'COLOR_SERVICE' | 'ANODIZING' | 'ABUTMENT' | 'MODEL_SCAN' | 'PATIENT_SCAN' | 'QUANTITY'

export interface CatalogProduct {
  id: string
  category: Category
  questions: ProductQuestions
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

/** `255.000 COP`. A mano, para que no dependa del idioma del navegador. */
export const money = (pesos: number) => `${String(pesos).replace(/\B(?=(\d{3})+$)/g, '.')} COP`

/** `255.000 COP`, «A cotizar», o nulo si quien mira no ha entrado. */
export function priceLabel({ price }: Pick<CatalogProduct, 'price'>) {
  if (price === undefined) return null
  return price === null ? 'A cotizar' : money(price)
}

/** Una foto casi 4:3 llena el recuadro; las demás van completas sobre un fondo difuminado, para no cortarlas. */
export const fillsFrame = (width: number, height: number) => width / height >= 1.3 && width / height <= 1.5
