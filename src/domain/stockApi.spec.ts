import { describe, expect, it } from 'vitest'
import { EMPTY_STOCK_FILTER, sizeOptions, stockQuery, visibleStock } from './stockApi'

const row = (name: string, available: number, over: object = {}) => ({
  referenceId: name,
  name,
  material: 'Zirconio',
  brand: 'Aidite',
  discType: 'Multicapa',
  available,
  ...over,
})

describe('stockQuery', () => {
  it('sin filtros no pide nada; con reposición pide solo lo de stock bajo', () => {
    expect(stockQuery(EMPTY_STOCK_FILTER, false)).toEqual({})
    expect(stockQuery(EMPTY_STOCK_FILTER, true)).toEqual({ onlyLow: true })
  })

  it('material, color y el tamaño elegido como diámetro y altura', () => {
    expect(stockQuery({ materialId: 'm1', colorId: 'c1', size: '98×18' }, false)).toEqual({
      materialId: 'm1',
      colorId: 'c1',
      diameter: 98,
      height: 18,
    })
  })
})

describe('sizeOptions', () => {
  it('cada tamaño una vez, del más chico al más grande', () => {
    expect(
      sizeOptions([
        { diameter: 98, height: 18 },
        { diameter: 98, height: 14 },
        { diameter: 98, height: 18 },
        { diameter: 95, height: 20 },
      ]),
    ).toEqual([
      { value: '95×20', label: '95 × 20 mm' },
      { value: '98×14', label: '98 × 14 mm' },
      { value: '98×18', label: '98 × 18 mm' },
    ])
  })
})

describe('visibleStock', () => {
  const rows = [row('98×18 A2', 5), row('98×14 A1', 0, { brand: 'Upcera' }), row('95×20 B1', 2)]

  it('busca por referencia, material, marca o tipo; «98x18» = «98×18»', () => {
    expect(visibleStock(rows, '98x18', false).map((r) => r.name)).toEqual(['98×18 A2'])
    expect(visibleStock(rows, 'upcera', false).map((r) => r.name)).toEqual(['98×14 A1'])
    expect(visibleStock(rows, '', false)).toEqual(rows)
  })

  it('la lista de reposición va de menos a más existencias', () => {
    expect(visibleStock(rows, '', true).map((r) => r.name)).toEqual(['98×14 A1', '95×20 B1', '98×18 A2'])
  })
})
