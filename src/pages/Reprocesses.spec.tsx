import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { ReprocessesPage } from './Reprocesses'

// Sin IndexedDB: el almacén carga la misma semilla ficticia que leen las pruebas.
const saved = vi.hoisted(() => ({ state: null as unknown }))
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
saved.state = seed
const area = seed.catalogs.areas[0]
const kpi = (label: string) => screen.getByText(label).parentElement!.parentElement!.textContent

describe('ReprocessesPage', () => {
  it('filtra por periodo, área y autorización, con etiquetas para quitarlos', async () => {
    const { user } = renderScreen(<ReprocessesPage />)
    expect(await screen.findByText('Tasa de reproceso')).toBeInTheDocument()
    const all = kpi('Unidades reprocesadas')
    await user.selectOptions(screen.getByLabelText('Periodo'), 'todo')
    await user.click(screen.getByRole('button', { name: /^Filtros/ }))
    await user.selectOptions(screen.getByLabelText('Área'), area.id)
    await user.selectOptions(within(screen.getByText('Fresado autorizado', { selector: 'span' }).parentElement!).getByRole('combobox'), 'no')
    expect(screen.getByRole('button', { name: /^Filtros/ })).toHaveTextContent('2')
    await user.click(screen.getByTitle('Quitar filtro Fresado autorizado'))
    await user.click(screen.getByTitle('Quitar filtro Área'))
    await user.selectOptions(screen.getByLabelText('Área'), area.id)
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(kpi('Unidades reprocesadas')).toBe(all)
  })

  it('agrupa la estadística por cada dimensión', async () => {
    const { user } = renderScreen(<ReprocessesPage />)
    expect(await screen.findByText('Estadísticas de reprocesos')).toBeInTheDocument()
    for (const name of ['Procedimiento', 'Material', 'Disco', 'Periodo', 'Motivo']) await user.click(screen.getByRole('button', { name }))
    await user.selectOptions(screen.getByText('Agrupar por').parentElement!.querySelector('select')!, 'fecha')
  })

  it('registra, edita y anula con motivo', async () => {
    const { user } = renderScreen(<ReprocessesPage />)
    await user.click(await screen.findByRole('button', { name: 'Registrar reproceso' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getAllByRole('button', { name: 'Editar' })[0])
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    const before = kpi('Unidades reprocesadas')
    await user.click(screen.getAllByRole('button', { name: 'Anular' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'Registrado por error')
    await user.click(within(dialog).getByRole('button', { name: 'Anular' }))
    expect(await screen.findByText('Reproceso anulado')).toBeInTheDocument()
    expect(kpi('Unidades reprocesadas')).not.toBe(before)
    expect(screen.getAllByText('Anulado').length).toBeGreaterThan(0)
  })
})
