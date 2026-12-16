import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { renderScreen } from '../../test/render'
import { CompareReport, DimensionReport, DiscrepanciesReport, OrdersReport, ProductionReport, ReprocessesReport, isInventoryReport, reportFilterKeys } from '.'
import { DataCard } from './DataCard'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const noop = () => undefined

describe('catálogo de reportes', () => {
  it('los de inventario y las gráficas de inventario usan los filtros de discos', () => {
    expect(isInventoryReport('existencias')).toBe(true)
    expect(isInventoryReport('produccion')).toBe(false)
    expect(reportFilterKeys('existencias')).toContain('reference')
    expect(reportFilterKeys('produccion')).toContain('procedure')
    expect(reportFilterKeys('existencias', 'physical')).toContain('procedure')
    expect(reportFilterKeys('produccion', 'stock')).toContain('reference')
  })
})

describe('DataCard', () => {
  it('oculta columnas sin título y avisa cuando no hay datos', () => {
    const { rerender } = render(<DataCard headers={['Grupo', 'Unidades', '']} rows={[['A', 3, 'oculto']]} />)
    expect(screen.getByText('A')).toBeInTheDocument()
    expect(screen.queryByText('oculto')).not.toBeInTheDocument()
    rerender(<DataCard headers={['Grupo']} rows={[]} />)
    expect(screen.getByText('Sin datos con los filtros seleccionados')).toBeInTheDocument()
  })
})

describe('reportes de fresado y control', () => {
  it('Producción: KPIs, granularidad y tabla', async () => {
    const setG = vi.fn()
    const { user } = renderScreen(<ProductionReport f={{}} g="mes" setG={setG} />)
    expect(await screen.findByText('Producción por periodo')).toBeInTheDocument()
    expect(screen.getByText('Discos distintos')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Semanal' }))
    expect(setG).toHaveBeenCalledWith('semana')
  })

  it('Por dimensión: cambia de métrica; por disco no cuenta discos distintos', async () => {
    const setMetric = vi.fn()
    const { user } = renderScreen(<DimensionReport f={{}} dim="material" metric="physical" setMetric={setMetric} title="Por material" />)
    expect(await screen.findByText('Discos distintos')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Unidades válidas' }))
    expect(setMetric).toHaveBeenCalledWith('valid')
  })

  it('Por disco: sin columna de discos distintos', async () => {
    renderScreen(<DimensionReport f={{}} dim="disco" metric="valid" setMetric={noop} title="Discos más utilizados" />)
    expect(await screen.findByText('Participación')).toBeInTheDocument()
    expect(screen.queryByText('Discos distintos')).not.toBeInTheDocument()
  })

  it('Órdenes, discrepancias y reprocesos', async () => {
    const { unmount } = renderScreen(<OrdersReport f={{}} />)
    expect(await screen.findByText('Órdenes por estado de verificación')).toBeInTheDocument()
    unmount()
    const d = renderScreen(<DiscrepanciesReport f={{}} />)
    expect(await screen.findByText('Discrepancias registradas')).toBeInTheDocument()
    d.unmount()
    const { user } = renderScreen(<ReprocessesReport f={{}} />)
    expect((await screen.findAllByText('Reprocesos')).length).toBeGreaterThan(0)
    await user.selectOptions(screen.getByRole('combobox'), 'fecha')
    expect(screen.getByRole('combobox')).toHaveValue('fecha')
  })

  it('Comparación: periodos, métrica y agrupación', async () => {
    const { user } = renderScreen(<CompareReport f={{}} />)
    expect(await screen.findByText('Comparación entre periodos')).toBeInTheDocument()
    expect(screen.getAllByText('Variación').length).toBeGreaterThan(0)
    const [metric, dim] = screen.getAllByRole('combobox')
    await user.selectOptions(metric, 'valid')
    await user.selectOptions(dim, 'area')
    const dates = document.querySelectorAll<HTMLInputElement>('input[type="date"]')
    for (const [i, v] of ['2000-01-01', '2100-01-01', '1990-01-01', '1990-02-01'].entries()) {
      await user.clear(dates[i])
      await user.type(dates[i], v)
    }
    expect(screen.getAllByText('nuevo').length).toBeGreaterThan(0)
  })
})
