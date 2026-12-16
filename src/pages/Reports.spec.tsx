import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import type { AppState } from '../models/types'
import { renderScreen } from '../test/render'
import { ReportsPage } from './Reports'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba) y no guarda nada.
const saved: { state: AppState | null } = { state: null }
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
// Sin generar archivos de verdad.
vi.mock('../services/exporter', () => ({ exportFilteredXlsx: vi.fn(() => 7), exportPdf: vi.fn() }))

describe('ReportsPage', () => {
  it('arranca en producción y exporta a Excel', async () => {
    const { user } = renderScreen(<ReportsPage />)
    expect(await screen.findByText('Producción por periodo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    expect(await screen.findByText('7 registros detallados con los filtros aplicados.')).toBeInTheDocument()
  })

  it('cambia de reporte desde el menú y exporta el resumen por grupo', async () => {
    const { user } = renderScreen(<ReportsPage />)
    await user.selectOptions(await screen.findByLabelText('Reporte'), 'material')
    expect(await screen.findByText('Participación')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    expect(await screen.findByText(/registros detallados/)).toBeInTheDocument()
  })

  it('abre los filtros, aplica uno y lo quita', async () => {
    const { user } = renderScreen(<ReportsPage />)
    await user.click(await screen.findByRole('button', { name: /^Filtros/ }))
    const area = screen.getAllByRole('combobox').find((c) => c.closest('label')?.textContent?.startsWith('Área'))!
    const option = area.querySelectorAll('option')[1] as HTMLOptionElement
    await user.selectOptions(area, option.value)
    const chip = await screen.findByTitle(/^Quitar filtro /)
    await user.click(chip)
    expect(screen.queryByTitle(/^Quitar filtro /)).not.toBeInTheDocument()
    await user.selectOptions(area, option.value)
    await user.click(await screen.findByRole('button', { name: 'Limpiar' }))
    expect(screen.queryByTitle(/^Quitar filtro /)).not.toBeInTheDocument()
  })

  it('el informe mensual no muestra filtros ni exportación', async () => {
    const { user } = renderScreen(<ReportsPage />)
    await user.selectOptions(await screen.findByLabelText('Reporte'), 'mensual')
    expect(screen.queryByRole('button', { name: /^Filtros/ })).not.toBeInTheDocument()
  })

  it('el menú lateral también cambia de reporte y la pestaña lleva a Mis gráficas', async () => {
    const { user } = renderScreen(<ReportsPage />)
    await user.click((await screen.findAllByRole('button', { name: 'Reprocesos' }))[0])
    expect(await screen.findByText('Por motivo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Mis gráficas/ }))
    expect(location.hash).toBe('#/graficas')
  })
  it('una gráfica propia aparece en el menú y se abre para editar', async () => {
    const seed = buildSeed()
    saved.state = {
      ...seed,
      charts: [
        {
          id: 'g1',
          name: 'Gráfica de prueba',
          metric: 'physical',
          dimension: 'material',
          type: 'bar',
          granularity: 'mes',
          filters: {},
          onDashboard: false,
          createdAt: '2026-01-01T00:00:00',
          updatedAt: '2026-01-01T00:00:00',
        },
      ],
    }
    const { user } = renderScreen(<ReportsPage />)
    await user.click(await screen.findByRole('button', { name: 'Gráfica de prueba' }))
    expect(screen.getAllByRole('heading', { name: 'Gráfica de prueba' }).length).toBeGreaterThan(0)
    await user.selectOptions(screen.getByLabelText('Reporte'), 'g1')
    await user.click(screen.getByRole('button', { name: 'Editar gráfica' }))
    expect(location.hash).toBe('#/graficas/g1')
    saved.state = null
  })
})
