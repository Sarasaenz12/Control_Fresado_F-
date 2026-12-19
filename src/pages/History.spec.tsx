import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { HistoryPage } from './History'

// Sin IndexedDB: el almacén carga la misma semilla ficticia que leen las pruebas (algunos de sus ids son aleatorios).
const saved = vi.hoisted(() => ({ state: null as unknown }))
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
vi.mock('../services/exporter', () => ({ exportRecordsXlsx: vi.fn() }))
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

const seed = buildSeed()
saved.state = seed
const area = seed.catalogs.areas[0]

describe('HistoryPage', () => {
  it('línea de tiempo: busca, filtra por tipo, periodo y área, y pagina', async () => {
    const { user } = renderScreen(<HistoryPage />)
    expect(await screen.findByText('Eventos')).toBeInTheDocument()
    if (seed.audit.length > 20) {
      await user.click(screen.getByRole('button', { name: 'Siguiente' }))
      expect(screen.getByText(/^21–/)).toBeInTheDocument()
    }
    await user.selectOptions(screen.getAllByRole('combobox').at(-1)!, 'verificacion')
    await user.selectOptions(screen.getAllByRole('combobox')[0], screen.getAllByRole('option', { name: 'Últimos 30 días' })[0])
    await user.click(screen.getByRole('button', { name: /^Filtros/ }))
    await user.selectOptions(screen.getByLabelText('Área'), area.id)
    const chip = screen.getByTitle('Quitar filtro Área')
    await user.click(chip)
    expect(screen.queryByTitle('Quitar filtro Área')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Área'), area.id)
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    await user.type(screen.getByPlaceholderText(/^Orden, paciente/), 'zzz-nadie')
    expect(screen.getByText('Sin eventos')).toBeInTheDocument()
  })

  it('registros: oculta anulados, exporta, corrige y anula con motivo', async () => {
    const { user } = renderScreen(<HistoryPage />)
    await user.click(await screen.findByRole('button', { name: /Registros de fresado/ }))
    const rowCount = () => Number(screen.getByRole('button', { name: /Registros de fresado/ }).textContent!.match(/\d+/)![0])
    const before = rowCount()
    await user.click(screen.getByRole('button', { name: 'Exportar Excel' }))
    expect(await screen.findByText('Excel generado')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Corregir' })[0])
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getAllByRole('button', { name: 'Anular' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'Registro duplicado')
    await user.click(within(dialog).getByRole('button', { name: 'Anular' }))
    expect(await screen.findByText('Registro anulado')).toBeInTheDocument()
    expect(screen.getAllByText('Anulado').length).toBeGreaterThan(0)
    await user.click(screen.getByLabelText('Mostrar registros anulados'))
    expect(rowCount()).toBeLessThan(before)
  })
})
