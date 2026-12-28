import { describe, expect, it } from 'vitest'
import { categoryCounts, filterProducts, priceLabel, type CatalogProduct } from './products'

const product = (over: Partial<CatalogProduct>): CatalogProduct => ({
  id: 'p1',
  category: 'CROWN',
  material: null,
  aestheticLevel: null,
  hasPhoto: false,
  name: 'Corona',
  description: '',
  note: null,
  facts: [],
  ...over,
})
const list = [
  product({ id: 'a', name: 'Corona Zirconio (Estético XT)', material: 'Zirconia' }),
  product({ id: 'b', name: 'Carilla Resina', category: 'VENEER', material: 'Resina' }),
  product({ id: 'c', name: 'Modelo impreso', category: 'SERVICE' }),
]
const ids = (q: string, category: Parameters<typeof filterProducts>[1]['category'] = null) => filterProducts(list, { q, category }).map((p) => p.id)

describe('filterProducts', () => {
  it('busca por palabras sueltas, sin tildes ni mayúsculas, en nombre, material y categoría', () => {
    expect(ids('ESTETICO corona')).toEqual(['a'])
    expect(ids('resina')).toEqual(['b'])
    expect(ids('servicios')).toEqual(['c'])
    expect(ids('  ')).toEqual(['a', 'b', 'c'])
  })

  it('combina la búsqueda con la categoría', () => {
    expect(ids('', 'VENEER')).toEqual(['b'])
    expect(ids('corona', 'VENEER')).toEqual([])
  })
})

it('cuenta los productos y deja fuera las categorías vacías', () => {
  expect(categoryCounts(list)).toEqual([
    { category: 'CROWN', count: 1 },
    { category: 'VENEER', count: 1 },
    { category: 'SERVICE', count: 1 },
  ])
})

it('el precio va en pesos, «A cotizar» si no es fijo y nada si no ha entrado', () => {
  expect(priceLabel(product({ price: 255000, quoteOnly: false }))).toBe('$255.000')
  expect(priceLabel(product({ price: null, quoteOnly: true }))).toBe('A cotizar')
  expect(priceLabel(product({}))).toBeNull()
})
