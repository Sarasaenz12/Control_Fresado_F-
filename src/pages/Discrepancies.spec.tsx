import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { DiscrepanciesPage } from './Discrepancies'

// Sin IndexedDB: la semilla ficticia trae una discrepancia de cada caso (faltante, excedente, manual y resuelta).
// Algunos ids de la semilla son aleatorios: el almacén carga exactamente la misma semilla que leen las pruebas.
const saved = vi.hoisted(() => ({ state: null as unknown }))
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
saved.state = seed
const byType = (type: string, status: string) => seed.discrepancies.find((d) => d.type === type && d.status === status)!
const missing = byType('faltante', 'abierta')
const manual = byType('informacion', 'abierta')
const resolved = byType('faltante', 'resuelta')
/** Filas visibles de la tabla (sin la cabecera). */
const rows = () => screen.getAllByRole('row').slice(1)

describe('DiscrepanciesPage', () => {
  it('filtra por estado, tipo y búsqueda desde los indicadores y la barra', async () => {
    const { user } = renderScreen(<DiscrepanciesPage />)
    expect(await screen.findByText('Diferencias entre las unidades autorizadas y las realmente fresadas.')).toBeInTheDocument()
    expect(rows()).toHaveLength(3)
    await user.click(screen.getByText('Resueltas', { selector: 'p, span, div' }))
    expect(rows()).toHaveLength(1)
    await user.click(screen.getByText('Faltantes'))
    expect(rows()).toHaveLength(1)
    await user.selectOptions(screen.getAllByRole('combobox')[0], '')
    await user.click(screen.getAllByRole('button', { name: 'Todas' })[0])
    expect(rows()).toHaveLength(4)
    await user.type(screen.getByPlaceholderText('Orden o paciente'), 'zzz-nadie')
    expect(screen.getByText('Sin discrepancias')).toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText('Orden o paciente'))
    await user.selectOptions(screen.getAllByRole('combobox')[1], 'abierta')
    expect(rows()).toHaveLength(3)
  })

  it('una faltante automática ofrece registrar fresado y abrir la orden', async () => {
    const { user } = renderScreen(<DiscrepanciesPage focus={missing.id} />)
    const panel = (await screen.findByText('Origen: fresados registrados')).closest('aside') as HTMLElement
    expect(within(panel).getByText(/Se resolverá automáticamente/)).toBeInTheDocument()
    if (within(panel).queryAllByRole('button', { name: 'Corregir' }).length) {
      await user.click(within(panel).getAllByRole('button', { name: 'Corregir' })[0])
      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      await user.keyboard('{Escape}')
    }
    await user.click(within(panel).getByRole('button', { name: 'Registrar fresado adicional' }))
    expect(location.hash).toMatch(new RegExp(`^#/ordenes/${missing.orderId}/verificar\\?linea=`))
    await user.click(within(panel).getByRole('button', { name: 'Abrir orden' }))
    expect(location.hash).toBe('#/ordenes/' + missing.orderId)
    await user.click(within(panel).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByText('Origen: fresados registrados')).not.toBeInTheDocument()
  })

  it('una manual se resuelve con descripción', async () => {
    const { user } = renderScreen(<DiscrepanciesPage focus={manual.id} />)
    const panel = (await screen.findByText('Registro manual')).closest('aside') as HTMLElement
    expect(within(panel).getByText(manual.notes!)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Marcar como resuelta' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'Se habló con el cliente')
    await user.click(within(dialog).getByRole('button', { name: 'Resolver' }))
    expect(await screen.findByText('Discrepancia resuelta')).toBeInTheDocument()
  })

  it('abrir una resuelta muestra todas y su resolución; elegir otra fila cambia el panel', async () => {
    const { user } = renderScreen(<DiscrepanciesPage focus={resolved.id} />)
    expect((await screen.findAllByText(/^Resuelta /)).length).toBeGreaterThan(0)
    expect(rows()).toHaveLength(4)
    await user.click(rows()[0])
    expect(screen.getByText('Origen: fresados registrados')).toBeInTheDocument()
  })
})
