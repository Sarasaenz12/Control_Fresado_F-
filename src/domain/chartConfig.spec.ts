import { describe, expect, it } from 'vitest'
import type { ChartConfig } from '../models/types'
import { dimensionAllowed } from './analytics'
import {
  chartNameError,
  chartSubtitle,
  duplicateChart,
  fixChart,
  metricNote,
  newChart,
  previewSubtitle,
  seriesAllowed,
  seriesTypeAllowed,
  stripEmpty,
} from './chartConfig'

const NOW = '2026-12-18T10:00:00'
const base: ChartConfig = newChart('CH1', NOW)

describe('newChart y duplicateChart', () => {
  it('gráfica nueva: unidades físicas por procedimiento en barras, sin filtros', () => {
    expect(base).toEqual({
      id: 'CH1',
      name: 'Nueva gráfica',
      metric: 'physical',
      dimension: 'procedimiento',
      type: 'bar',
      granularity: 'mes',
      filters: {},
      onDashboard: false,
      createdAt: NOW,
      updatedAt: NOW,
    })
  })
  it('la copia lleva otro id, «(copia)» y no aparece en el dashboard', () => {
    expect(duplicateChart({ ...base, onDashboard: true }, 'CH2', 'luego')).toMatchObject({
      id: 'CH2',
      name: 'Nueva gráfica (copia)',
      onDashboard: false,
      createdAt: 'luego',
      updatedAt: 'luego',
    })
  })
})

describe('stripEmpty', () => {
  it('quita los filtros vacíos', () => {
    expect(stripEmpty({ area: '', material: 'zr', from: undefined })).toEqual({ material: 'zr' })
  })
})

describe('seriesAllowed y seriesTypeAllowed', () => {
  it('la serie no puede ser la agrupación principal', () => {
    expect(seriesAllowed(base, 'procedimiento')).toBe('Ya es la agrupación principal.')
    expect(seriesAllowed(base, 'material')).toBe(dimensionAllowed('physical', 'material'))
  })
  it('con series no se admiten gráficas circulares ni barras horizontales', () => {
    const c = { ...base, series: 'material' as const }
    expect(seriesTypeAllowed('pie', c)).toBe('Una gráfica circular no admite series desglosadas.')
    expect(seriesTypeAllowed('donut', c)).toBe('Una gráfica circular no admite series desglosadas.')
    expect(seriesTypeAllowed('hbar', c)).toBe('Con series desglosadas usa barras verticales (apiladas).')
    expect(seriesTypeAllowed('bar', c)).toBeNull()
    expect(seriesTypeAllowed('pie', base)).toBeNull()
  })
})

describe('fixChart', () => {
  it('cambia la agrupación incompatible por la primera permitida', () => {
    const bad = (['procedimiento', 'material', 'fecha', 'disco', 'motivo', 'estado'] as const).find((d) => dimensionAllowed('stock', d))
    if (bad) expect(dimensionAllowed('stock', fixChart({ ...base, metric: 'stock', dimension: bad }).dimension)).toBeNull()
  })
  it('quita una serie que coincide con la agrupación y corrige el tipo', () => {
    expect(fixChart({ ...base, series: 'procedimiento' }).series).toBeUndefined()
    expect(fixChart({ ...base, series: 'material', type: 'pie' }).type).toBe('bar')
  })
  it('una gráfica válida no cambia', () => {
    expect(fixChart(base)).toEqual(base)
  })
})

describe('textos', () => {
  it('subtítulos de la tarjeta y de la vista previa', () => {
    expect(chartSubtitle(base)).toMatch(/ por procedimiento$/)
    expect(chartSubtitle({ ...base, series: 'material' })).toMatch(/ por procedimiento y material$/)
    expect(previewSubtitle(base)).toMatch(/· Procedimiento$/)
    expect(previewSubtitle({ ...base, series: 'material', filters: { area: 'a1' } })).toMatch(/· desglosado por material · con filtros$/)
  })
  it('nota de las métricas de inventario y nombre obligatorio', () => {
    expect(metricNote('stock')).toMatch(/foto actual del inventario/)
    expect(metricNote('low_refs')).toBe(metricNote('out_refs'))
    expect(metricNote('units_per_disc')).toMatch(/^Promedio de unidades fresadas/)
    expect(metricNote('usage_days')).toMatch(/^Promedio de días/)
    expect(metricNote('physical')).toBeNull()
    expect(chartNameError('  ')).toBe('Escribe un nombre.')
    expect(chartNameError('Mi gráfica')).toBe('')
  })
})
