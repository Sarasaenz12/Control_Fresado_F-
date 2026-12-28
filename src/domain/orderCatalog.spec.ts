import { describe, expect, it } from 'vitest'
import { catalogPrice, catalogProcedures, filterProcedures } from './orderCatalog'
import type { ProductApi, VersionApi } from './productsApi'

const version = (name: string, active = true): VersionApi => ({ name, summary: '', description: '', note: null, facts: [], active, price: 1000 })
const product = (id: string, over: Partial<ProductApi['versions']>, material: string | null = null): ProductApi => ({
  id,
  category: 'CROWN',
  questions: 'CROWN',
  material,
  aestheticLevel: id === 'p1' ? 3 : null,
  hasPhoto: false,
  versions: { DOCTOR: null, DENTAL_TECHNICIAN: null, PUBLIC: null, ...over },
})
const products = [
  product('p1', { DOCTOR: version('Corona Zirconio'), DENTAL_TECHNICIAN: version('Corona base* Zirconio') }, 'Zirconia'),
  product('p2', { DENTAL_TECHNICIAN: version('Cofia Zirconio Base') }, 'Zirconia'),
  product('p3', { DOCTOR: version('Corona vieja', false) }),
  product('p4', { DOCTOR: version('Carilla Estética') }, 'Disilicato de litio'),
]

describe('procedimientos del catálogo para una orden', () => {
  it('cada cliente tiene los de su catálogo, con su nombre, por orden alfabético y sin los apagados', () => {
    expect(catalogProcedures(products, 'DOCTOR').map((p) => p.name)).toEqual(['Carilla Estética', 'Corona Zirconio'])
    expect(catalogProcedures(products, 'DENTAL_TECHNICIAN').map((p) => p.name)).toEqual(['Cofia Zirconio Base', 'Corona base* Zirconio'])
  })

  it('resume la categoría, el material y las estrellas', () => {
    expect(catalogProcedures(products, 'DOCTOR').map((p) => p.summary)).toEqual(['Coronas · Disilicato de litio', 'Coronas · Zirconia · ★★★'])
  })

  it('«corona» no trae lo que solo está en la categoría Coronas', () => {
    expect(filterProcedures(catalogProcedures(products, 'DENTAL_TECHNICIAN'), 'corona').map((p) => p.id)).toEqual(['p1'])
  })

  it('da el precio por el nombre, sin importar tildes, mayúsculas ni espacios', () => {
    const list = catalogProcedures(products, 'DOCTOR')
    expect(catalogPrice(list, ' carilla  ESTETICA ')).toBe(1000)
    expect(catalogPrice(list, 'Corona')).toBeNull()
  })

  it('busca por palabras en cualquier orden, también por material y sin tildes', () => {
    const list = catalogProcedures(products, 'DOCTOR')
    expect(filterProcedures(list, 'zirconio corona').map((p) => p.id)).toEqual(['p1'])
    expect(filterProcedures(list, 'estetica litio').map((p) => p.id)).toEqual(['p4'])
    expect(filterProcedures(list, '')).toHaveLength(2)
  })
})
