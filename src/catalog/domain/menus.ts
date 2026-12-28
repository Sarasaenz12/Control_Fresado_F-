// ===== Los tres catálogos de VANTIA: qué dice cada uno y cómo agrupa sus productos (puro) =====
// Los textos son los de los catálogos publicados.
import type { ClientType } from './account'
import type { CatalogProduct, Category } from './products'

export type MenuKind = ClientType | 'PATIENTS'

export interface Menu {
  kind: MenuKind
  pill: string
  eyebrow: string
  title: string
  intro: string
  /** Lo que va después de «50 referencias · ». */
  about: string
  remark?: string
  pillars: string[]
  /** Singular y plural de lo que se cuenta. */
  noun: [string, string]
  searchLabel: string
  /** A quién va dirigido; sale antes de la categoría. */
  segment?: string
  categories: Record<Category, string>
  cardLink: string
  sheetEyebrow: string
  footer: string
}

const CATEGORIES = {
  CROWN: 'Coronas',
  VENEER: 'Carillas',
  INLAY: 'Incrustaciones',
  PROVISIONAL: 'Provisionales',
  TITANIUM: 'Componentes de titanio',
  SERVICE: 'Servicios adicionales',
  DIAGNOSTIC: 'Diagnóstico digital',
}

const PATIENTS: Menu = {
  kind: 'PATIENTS',
  pill: 'Guía para pacientes',
  eyebrow: 'Tu sonrisa, en digital',
  title: 'Conoce los tratamientos para tu sonrisa',
  intro:
    'Coronas, carillas, incrustaciones y provisionales fabricados con tecnología digital de precisión. Explora las opciones y conversa con tu odontólogo para elegir la ideal para ti.',
  about: 'Información general para pacientes.',
  pillars: ['Tecnología digital', 'Materiales de alta calidad', 'Precisión', 'Sonrisa natural'],
  noun: ['tratamiento', 'tratamientos'],
  searchLabel: 'Buscar tratamientos',
  categories: CATEGORIES,
  cardLink: 'Conocer más',
  sheetEyebrow: 'Sobre este tratamiento',
  footer: 'VANTIA 2027 · Información de carácter general con imágenes ilustrativas. Tu odontólogo es quien indica el tratamiento más adecuado para ti.',
}

/** Lo común de los dos catálogos con precios. */
const PRICED = {
  pill: 'Portafolio 2027',
  eyebrow: 'Catálogo comercial digital',
  intro:
    'Explora los servicios, compara alternativas y consulta el valor de cada producto. Encuentra la referencia que necesitas y comparte su ficha con nuestro equipo.',
  about: 'Tarifas VANTIA 2027 · Catálogo para consulta comercial.',
  pillars: ['Flujo 100% digital', 'Materiales de alta tecnología', 'Precisión', 'Estética superior'],
  noun: ['referencia', 'referencias'] as [string, string],
  searchLabel: 'Buscar productos',
  categories: { ...CATEGORIES, TITANIUM: 'Servicios', SERVICE: 'Servicios', DIAGNOSTIC: 'Servicios' },
  cardLink: 'Ver ficha completa',
  sheetEyebrow: 'Precio de catálogo',
}

export const MENUS: Record<MenuKind, Menu> = {
  PATIENTS,
  DOCTOR: {
    ...PRICED,
    kind: 'DOCTOR',
    title: 'Catálogo para odontólogos y servicios especializados',
    segment: 'Odontólogos',
    footer:
      'VANTIA 2027 · Imagen ilustrativa asignada al producto en el archivo del catálogo. La elección de material y la indicación clínica corresponde al profesional tratante. Valores expresados en COP.',
  },
  DENTAL_TECHNICIAN: {
    ...PRICED,
    kind: 'DENTAL_TECHNICIAN',
    title: 'Catálogo para técnicos dentales y servicios especializados',
    remark: '* Base hace referencia a restauración sin acabado, sin terminación',
    segment: 'Técnicos dentales',
    footer:
      'VANTIA 2027 · Las imágenes son ilustrativas. Nivel ★ a ★★★★★: escala estética comercial propia, no certificación clínica. Valores expresados en COP.',
  },
}

/** `50 referencias`, `1 tratamiento`. */
export const countLabel = ({ noun }: Menu, count: number) => `${count} ${noun[count === 1 ? 0 : 1]}`

export interface ProductFilter {
  q: string
  /** El nombre del grupo; nulo = todos. */
  group: string | null
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
const wordsOf = (text: string) =>
  plain(text)
    .split(/[^a-z0-9+]+/)
    .filter(Boolean)

/** Palabras sueltas en cualquier orden. Las de una o dos letras (nt, ht, xt) tienen que empezar una palabra. */
export function filterProducts(products: CatalogProduct[], menu: Menu, { q, group }: ProductFilter) {
  const wanted = wordsOf(q)
  return products.filter((p) => {
    const label = menu.categories[p.category]
    if (group && label !== group) return false
    const words = wordsOf([p.name, p.material, label, menu.kind === 'PATIENTS' && p.description].filter(Boolean).join(' '))
    return wanted.every((w) => words.some((word) => (w.length <= 2 ? word.startsWith(w) : word.includes(w))))
  })
}

/** Los grupos que tienen productos, en el orden de los botones. */
export function groupCounts(products: CatalogProduct[], { categories }: Menu) {
  return [...new Set(Object.values(categories))]
    .map((group) => ({ group, count: products.filter((p) => categories[p.category] === group).length }))
    .filter(({ count }) => count > 0)
}
