import { describe, expect, it } from 'vitest'
import { MOVEMENT_LABEL, REPORTS_API, countPoints, hasInventoryFilters, referenceOptions, reportFileName, reportRequest, yearToDate } from './reportsApi'

describe('reportes del servidor', () => {
  it('nueve reportes en dos grupos', () => {
    expect(REPORTS_API.map((r) => r.id)).toEqual([
      'produccion',
      'area',
      'material',
      'procedimiento',
      'existencias',
      'en-uso',
      'movimientos',
      'tiempos',
      'compras',
    ])
    expect(new Set(REPORTS_API.map((r) => r.group))).toEqual(new Set(['Producción', 'Inventario']))
  })

  it('cada reporte sabe a qué ruta ir y si lleva periodo', () => {
    const range = { from: '2026-01-01', to: '2026-12-19' }
    expect(reportRequest('area', range)).toEqual({ path: '/api/reports/consolidated', query: range })
    expect(reportRequest('existencias', range)).toEqual({ path: '/api/reports/inventory/stock', query: {} })
    expect(reportRequest('en-uso', range)).toEqual({ path: '/api/reports/inventory/in-use', query: {} })
    expect(reportRequest('tiempos', range)).toEqual({ path: '/api/reports/inventory/usage-times', query: range })
    expect(REPORTS_API.find((r) => r.id === 'existencias')?.period).toBe(false)
  })

  it('los de inventario llevan material y referencia si se eligen; los de producción no', () => {
    const p = { from: '2026-01-01', to: '2026-12-19', materialId: 'm1', referenceId: 'r1' }
    expect(reportRequest('compras', p)).toEqual({ path: '/api/reports/inventory/purchases', query: p })
    expect(reportRequest('existencias', p).query).toEqual({ materialId: 'm1', referenceId: 'r1' })
    expect(reportRequest('en-uso', { ...p, materialId: '', referenceId: '' }).query).toEqual({})
    expect(reportRequest('area', p).query).toEqual({ from: '2026-01-01', to: '2026-12-19' })
    expect(hasInventoryFilters('movimientos')).toBe(true)
    expect(hasInventoryFilters('produccion')).toBe(false)
  })

  it('referencias para filtrar: las del material elegido (o todas), con su material delante', () => {
    const refs = [
      { id: 'r1', name: '98×18 A2', material: 'Zirconio' },
      { id: 'r2', name: '98×14 B1', material: 'PMMA' },
    ]
    expect(referenceOptions(refs, '')).toEqual([
      { value: 'r2', label: 'PMMA · 98×14 B1' },
      { value: 'r1', label: 'Zirconio · 98×18 A2' },
    ])
    expect(referenceOptions(refs, 'Zirconio')).toEqual([{ value: 'r1', label: 'Zirconio · 98×18 A2' }])
  })

  it('nombre del Excel por reporte y periodo', () => {
    expect(reportFileName('compras', { from: '2026-01-01', to: '2026-12-19' })).toBe('compras_2026-01-01_2026-12-19.xlsx')
    expect(reportFileName('existencias', { from: '2026-01-01', to: '2026-12-19' })).toBe('existencias.xlsx')
  })

  it('periodo por defecto: del 1 de enero a hoy', () => {
    expect(yearToDate('2026-12-19')).toEqual({ from: '2026-01-01', to: '2026-12-19' })
  })

  it('conteos a puntos de gráfico, con etiqueta opcional', () => {
    expect(countPoints([{ key: 'LAB', pieces: 3 }], (k) => (k === 'LAB' ? 'Laboratorio' : k))).toEqual([{ key: 'LAB', label: 'Laboratorio', value: 3 }])
    expect(countPoints([{ key: 'Zirconio', pieces: 2 }])).toEqual([{ key: 'Zirconio', label: 'Zirconio', value: 2 }])
    expect(MOVEMENT_LABEL.RETURN).toBe('Devolución')
  })
})
