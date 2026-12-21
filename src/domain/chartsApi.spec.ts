import { describe, expect, it } from 'vitest'
import { CHART_DIMENSIONS_API, chartExcel, chartSubtitle, fixDimension, piecesPoints, stockPoints } from './chartsApi'

const consolidated = {
  from: '2026-12-01',
  to: '2026-12-19',
  total: 5,
  byDay: [
    { key: '2026-12-14', pieces: 2 },
    { key: '2026-12-16', pieces: 3 },
  ],
  byMonth: [{ key: '2026-12', pieces: 5 }],
  byArea: [
    { key: 'LAB', pieces: 4 },
    { key: 'CLINIC', pieces: 1 },
  ],
  byMaterial: [{ key: 'Zirconio', pieces: 5 }],
  byProcedure: [{ key: 'Corona', pieces: 5 }],
}

const stock = {
  totals: { available: 5, inUse: 0, retired: 0 },
  items: [
    {
      referenceId: 'a',
      name: '98×18 A2',
      material: 'Zirconio',
      brand: 'X',
      discType: 'ST',
      available: 3,
      inUse: 0,
      retired: 0,
      minStock: null,
      lowStock: false,
    },
    {
      referenceId: 'b',
      name: '98×14 A1',
      material: 'Zirconio',
      brand: 'X',
      discType: 'ST',
      available: 1,
      inUse: 0,
      retired: 0,
      minStock: null,
      lowStock: false,
    },
    { referenceId: 'c', name: '98×20', material: 'PMMA', brand: 'Y', discType: 'ST', available: 1, inUse: 0, retired: 0, minStock: null, lowStock: false },
  ],
}

describe('Mis gráficas desde el servidor', () => {
  it('cada métrica tiene sus agrupaciones; al cambiar de métrica la agrupación se corrige', () => {
    expect(CHART_DIMENSIONS_API.AVAILABLE_DISCS.map((d) => d.id)).toEqual(['REFERENCE', 'MATERIAL'])
    expect(fixDimension('AVAILABLE_DISCS', 'MONTH')).toBe('REFERENCE')
    expect(fixDimension('AVAILABLE_DISCS', 'MATERIAL')).toBe('MATERIAL')
    expect(fixDimension('VALID_PIECES', 'REFERENCE')).toBe('DAY')
  })

  it('piezas válidas del consolidado por fecha, área, material y procedimiento', () => {
    expect(piecesPoints(consolidated, 'DAY').map((p) => p.value)).toEqual([2, 3])
    expect(piecesPoints(consolidated, 'MONTH')).toEqual([{ key: '2026-12', label: 'dic 2026', value: 5 }])
    expect(piecesPoints(consolidated, 'WEEK').map((p) => p.value)).toEqual([5])
    expect(piecesPoints(consolidated, 'AREA').map((p) => `${p.label}=${p.value}`)).toEqual(['Laboratorio=4', 'Clínica=1'])
    expect(piecesPoints(consolidated, 'MATERIAL')[0].label).toBe('Zirconio')
    expect(piecesPoints(consolidated, 'PROCEDURE')[0].label).toBe('Corona')
  })

  it('discos disponibles por referencia o sumados por material', () => {
    expect(stockPoints(stock, 'REFERENCE').map((p) => `${p.label}=${p.value}`)).toEqual(['Zirconio 98×18 A2=3', 'Zirconio 98×14 A1=1', 'PMMA 98×20=1'])
    expect(stockPoints(stock, 'MATERIAL')).toEqual([
      { key: 'Zirconio', label: 'Zirconio', value: 4 },
      { key: 'PMMA', label: 'PMMA', value: 1 },
    ])
  })

  it('subtítulo: métrica y agrupación', () => {
    expect(chartSubtitle({ metric: 'VALID_PIECES', dimension: 'AREA' })).toBe('Piezas válidas · por área')
    expect(chartSubtitle({ metric: 'AVAILABLE_DISCS', dimension: 'MATERIAL' })).toBe('Discos disponibles (ahora) · por material')
  })
})

describe('Excel de una gráfica', () => {
  const points = [
    { key: 'LAB', label: 'Laboratorio', value: 4 },
    { key: 'CLINIC', label: 'Clínica', value: 2 },
  ]

  it('una fila por punto de la gráfica, con la agrupación y la métrica como encabezados, y el total', () => {
    const x = chartExcel({ name: 'Por área', metric: 'VALID_PIECES', dimension: 'AREA' }, points, { from: '2026-01-01', to: '2026-12-21' })
    expect(x.sheet).toBe('Por área')
    expect(x.rows).toEqual([
      { Área: 'Laboratorio', Piezas: 4 },
      { Área: 'Clínica', Piezas: 2 },
      { Área: 'Total', Piezas: 6 },
    ])
    expect(x.fileName).toBe('Por_área_2026-01-01_2026-12-21.xlsx')
  })

  it('los discos disponibles son de ahora: el archivo no lleva periodo', () => {
    const x = chartExcel({ name: 'Stock / material', metric: 'AVAILABLE_DISCS', dimension: 'MATERIAL' }, [{ label: 'Zirconio', value: 3 }], {
      from: '2026-01-01',
      to: '2026-12-21',
    })
    expect(x.rows[0]).toEqual({ Material: 'Zirconio', Discos: 3 })
    expect(x.fileName).toBe('Stock_material.xlsx')
  })

  it('el nombre de la hoja respeta los límites de Excel (31 caracteres, sin : \\ / ? * [ ])', () => {
    const x = chartExcel({ name: 'Piezas: [día] / semana? mucho más que treinta y un', metric: 'VALID_PIECES', dimension: 'DAY' }, [], { from: 'a', to: 'b' })
    expect(x.sheet).toBe('Piezas día semana mucho más que')
    expect(x.sheet.length).toBeLessThanOrEqual(31)
    expect(x.rows).toEqual([{ Día: 'Total', Piezas: 0 }])
  })
})
