import { describe, expect, it } from 'vitest'
import { countLabel, filterProducts, groupCounts, MENUS, type ProductFilter } from './menus'
import type { CatalogProduct } from './products'

const product = (over: Partial<CatalogProduct>): CatalogProduct => ({
  id: 'p1',
  category: 'CROWN',
  questions: 'CROWN',
  material: null,
  aestheticLevel: null,
  hasPhoto: false,
  name: 'Corona',
  summary: '',
  description: '',
  note: null,
  facts: [],
  ...over,
})
const list = [
  product({ id: 'a', name: 'Corona Zirconio (Estético XT)', material: 'Zirconia', description: 'Cubre el diente' }),
  product({ id: 'b', name: 'Carilla Extra', category: 'VENEER', material: 'Resina' }),
  product({ id: 'c', name: 'Escáner', category: 'DIAGNOSTIC' }),
  product({ id: 'd', name: 'Abutment', category: 'TITANIUM' }),
]
const { DOCTOR, PATIENTS } = MENUS
const ids = (filter: Partial<ProductFilter>, menu = DOCTOR) => filterProducts(list, menu, { q: '', group: null, ...filter }).map((p) => p.id)

describe('filterProducts', () => {
  it('busca por palabras sueltas, sin tildes ni mayúsculas, en nombre, material y grupo', () => {
    expect(ids({ q: 'ESTETICO corona' })).toEqual(['a'])
    expect(ids({ q: 'resina' })).toEqual(['b'])
    expect(ids({ q: 'servicios' })).toEqual(['c', 'd'])
    expect(ids({ q: '  ' })).toEqual(['a', 'b', 'c', 'd'])
  })

  it('una sigla corta tiene que empezar una palabra', () => {
    expect(ids({ q: 'xt' })).toEqual(['a'])
  })

  it('a los pacientes también les busca en la descripción', () => {
    expect(ids({ q: 'cubre' }, PATIENTS)).toEqual(['a'])
    expect(ids({ q: 'cubre' })).toEqual([])
  })

  it('combina la búsqueda con el grupo', () => {
    expect(ids({ group: 'Carillas' })).toEqual(['b'])
    expect(ids({ q: 'corona', group: 'Carillas' })).toEqual([])
  })
})

it('doctores y técnicos ven los servicios juntos; los pacientes, separados', () => {
  expect(groupCounts(list, DOCTOR)).toEqual([
    { group: 'Coronas', count: 1 },
    { group: 'Carillas', count: 1 },
    { group: 'Servicios', count: 2 },
  ])
  expect(groupCounts(list, PATIENTS).map((g) => g.group)).toEqual(['Coronas', 'Carillas', 'Componentes de titanio', 'Diagnóstico digital'])
})

it('cuenta en singular y en plural', () => {
  expect(countLabel(DOCTOR, 1)).toBe('1 referencia')
  expect(countLabel(PATIENTS, 0)).toBe('0 tratamientos')
})
