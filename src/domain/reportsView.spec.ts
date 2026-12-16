import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { aggregate } from './analytics'
import { compareRows, defaultComparePeriods, dimensionRows, printableFilters, productionRows, variation } from './reportsView'

const s = buildSeed()

describe('productionRows', () => {
  it('cruza físicas y válidas por periodo', () => {
    const rows = productionRows(s, {}, 'mes')
    const ph = aggregate(s, 'physical', 'fecha', {}, 'mes')
    expect(rows).toHaveLength(ph.length)
    expect(rows[0]).toEqual({
      label: ph[0].label,
      'Unidades físicas': ph[0].value,
      'Unidades válidas': aggregate(s, 'valid', 'fecha', {}, 'mes').find((v) => v.key === ph[0].key)?.value ?? 0,
    })
  })
})

describe('dimensionRows', () => {
  const data = [
    { key: 'a', label: 'A', value: 3 },
    { key: 'b', label: 'B', value: 1 },
  ]
  it('agrega porcentaje y discos distintos', () => {
    expect(dimensionRows(data, [{ key: 'a', label: 'A', value: 2 }], 'material')).toEqual([
      ['A', 3, '75%', 2],
      ['B', 1, '25%', 0],
    ])
  })
  it('por disco no cuenta discos; sin unidades el porcentaje es 0%', () => {
    expect(dimensionRows(data, [], 'disco')[0]).toEqual(['A', 3, '75%', ''])
    expect(dimensionRows([{ key: 'a', label: 'A', value: 0 }], [], 'material')).toEqual([['A', 0, '0%', 0]])
  })
})

describe('variation', () => {
  it('porcentaje con signo; sin base no hay variación', () => {
    expect(variation(12, 10)).toBe('+20%')
    expect(variation(5, 10)).toBe('-50%')
    expect(variation(10, 10)).toBe('+0%')
    expect(variation(3, 0)).toBe('—')
  })
})

describe('defaultComparePeriods', () => {
  it('A es el mes anterior y B el previo a ese', () => {
    expect(defaultComparePeriods(new Date(2026, 11, 16))).toEqual({
      a: { from: new Date(2026, 10, 1).toISOString().slice(0, 10), to: new Date(2026, 11, 1).toISOString().slice(0, 10) },
      b: { from: new Date(2026, 9, 1).toISOString().slice(0, 10), to: new Date(2026, 10, 1).toISOString().slice(0, 10) },
    })
  })
})

describe('compareRows', () => {
  it('une los grupos de ambos periodos con su variación y totales', () => {
    const a = { from: '2000-01-01', to: '2100-01-01' }
    const b = { from: '1990-01-01', to: '1990-02-01' }
    const r = compareRows(s, 'physical', 'procedimiento', {}, a, b)
    expect(r.totalA).toBe(aggregate(s, 'physical', 'procedimiento', a).reduce((x, y) => x + y.value, 0))
    expect(r.totalB).toBe(0)
    expect(r.rows.length).toBeGreaterThan(0)
    expect(r.rows.every((x) => x['Periodo B'] === 0 && x.delta === null)).toBe(true)
  })

  it('el periodo propio reemplaza las fechas del filtro general', () => {
    const p = { from: '2000-01-01', to: '2100-01-01' }
    const r = compareRows(s, 'physical', 'procedimiento', { from: '2100-01-01', to: '2100-02-01' }, p, p)
    expect(r.totalA).toBe(r.totalB)
    expect(r.totalA).toBeGreaterThan(0)
    expect(r.rows.every((x) => x.delta === 0)).toBe(true)
  })
})

describe('printableFilters', () => {
  it('lista los filtros con valor o dice «ninguno»', () => {
    expect(printableFilters({ from: '2026-01-01', area: undefined, material: 'm1' })).toBe('from: 2026-01-01 · material: m1')
    expect(printableFilters({})).toBe('ninguno')
  })
})
