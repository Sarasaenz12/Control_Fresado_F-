import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import type { AppState, ChartConfig } from '../models/types'
import { newChart } from '../domain/chartConfig'
import { renderScreen } from '../test/render'
import { ChartBuilder, MyChartsPage } from './ChartBuilder'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba) y no guarda nada.
const saved: { state: AppState | null } = { state: null }
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
vi.mock('../services/exporter', () => ({ exportFilteredXlsx: vi.fn(() => 4) }))

const chart: ChartConfig = { ...newChart('CH-T', '2026-01-01T00:00:00'), name: 'Gráfica de prueba', series: 'material' }
const withChart = () => ({ ...buildSeed(), charts: [chart] })

describe('MyChartsPage', () => {
  it('sin gráficas invita a crear una', async () => {
    saved.state = null
    const { user } = renderScreen(<MyChartsPage />)
    expect(await screen.findByText('Aún no tienes gráficas')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Nueva gráfica' })[0])
    expect(location.hash).toBe('#/graficas/nueva')
    await user.click(screen.getByRole('button', { name: /^Reportes prediseñados/ }))
    expect(location.hash).toBe('#/reportes')
  })

  it('edita, duplica y elimina una gráfica', async () => {
    saved.state = withChart()
    const { user } = renderScreen(<MyChartsPage />)
    expect(await screen.findByText('Gráfica de prueba')).toBeInTheDocument()
    expect(screen.getByText(/ por procedimiento y material$/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    expect(await screen.findByText('Gráfica de prueba (copia)')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Eliminar' }).at(-1)!)
    expect(await screen.findByText('Gráfica eliminada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    expect(location.hash).toMatch(/^#\/graficas\/CH/)
    saved.state = null
  })
})

describe('ChartBuilder', () => {
  it('nueva: configura métrica, agrupación, series y tipo, y guarda', async () => {
    saved.state = null
    const { user } = renderScreen(<ChartBuilder />)
    expect(await screen.findByText('Constructor de gráficas')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Fecha/ }))
    await user.click(screen.getByRole('button', { name: 'Semana' }))
    await user.click(screen.getAllByRole('button', { name: /^Material/ })[1]) // el de «Desglosar por»
    expect(screen.getByText(/desglosado por material/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sin desglose' }))
    const name = screen.getAllByRole('textbox')[0]
    await user.clear(name)
    expect(screen.getByText('Escribe un nombre.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await user.type(name, 'Producción semanal')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Gráfica guardada')).toBeInTheDocument()
    expect(location.hash).toMatch(/^#\/graficas\/CH/)
  })

  it('métricas de inventario muestran su aclaración; se puede exportar', async () => {
    saved.state = null
    const { user } = renderScreen(<ChartBuilder />)
    for (const [label, note] of [
      [/^Existencias disponibles/, /foto actual del inventario/],
      [/^Unidades fresadas por disco/, /^Promedio de unidades fresadas/],
      [/^Duración promedio/, /^Promedio de días/],
    ] as const) {
      await user.click((await screen.findAllByRole('button')).find((b) => label.test(b.textContent ?? ''))!)
      expect(screen.getByText(note)).toBeInTheDocument()
    }
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    expect(await screen.findByText('Excel exportado')).toBeInTheDocument()
  })

  it('editar una existente: abre guardada y, con series, deshabilita la circular', async () => {
    saved.state = withChart()
    const { user } = renderScreen(<ChartBuilder id="CH-T" />)
    expect(await screen.findByText('Editar gráfica')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardada' })).toBeInTheDocument()
    for (const b of screen.getAllByTitle('Una gráfica circular no admite series desglosadas.')) expect(b).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    await user.click(screen.getByRole('button', { name: /Mis gráficas/ }))
    expect(location.hash).toBe('#/graficas')
    saved.state = null
  })
})
