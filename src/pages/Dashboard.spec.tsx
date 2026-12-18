import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import type { AppState } from '../models/types'
import { greeting } from '../domain/dashboard'
import { renderScreen } from '../test/render'
import { Dashboard } from './Dashboard'

// Sin IndexedDB ni esperas: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba).
const saved: { state: AppState | null } = { state: null }
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
vi.mock('../services/wait', () => ({ wait: async () => undefined }))

describe('Dashboard', () => {
  it('saluda, cambia el periodo y la granularidad, y sincroniza', async () => {
    saved.state = null
    const { user } = renderScreen(<Dashboard />)
    expect(await screen.findByText(new RegExp(`^${greeting(new Date().getHours())}, `))).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Periodo'), 'todo')
    await user.click(screen.getByRole('button', { name: 'Día' }))
    await user.click(screen.getByRole('button', { name: 'Mes' }))
    await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
    expect(await screen.findByText(/^Sincronización/)).toBeInTheDocument()
  })

  it('los indicadores llevan a su lista', async () => {
    saved.state = null
    const { user } = renderScreen(<Dashboard />)
    for (const [label, hash] of [
      ['Pendientes de verificar', '#/ordenes?estado=pendiente'],
      ['Con discrepancias', '#/ordenes?estado=discrepancias'],
      ['Unidades fresadas', '#/reportes'],
      ['Referencias por reponer', '#/inventario?estado=reponer'],
    ]) {
      await user.click(await screen.findByText(label))
      expect(location.hash).toBe(hash)
    }
    await user.click(screen.getByRole('button', { name: 'Nueva orden' }))
    expect(location.hash).toBe('#/ordenes?nueva=1')
  })

  it('lista los pendientes por urgencia, con «Ver todo» y el ingreso de discos', async () => {
    saved.state = null
    const { user } = renderScreen(<Dashboard />)
    expect(await screen.findByText(/asunto\(s\) por atender$/)).toBeInTheDocument()
    expect(screen.getByText(/^Discrepancias abiertas · /)).toBeInTheDocument()
    expect(screen.getAllByText('Ver todo').length).toBeGreaterThan(0)
    const ingreso = screen.queryAllByRole('button', { name: 'Ingreso' })
    if (ingreso.length) {
      await user.click(ingreso[0])
      expect(location.hash).toMatch(/^#\/inventario\?ingreso=/)
    }
  })

  it('sin pendientes muestra que todo está en orden', async () => {
    const st = buildSeed()
    saved.state = { ...st, orders: [], discrepancies: [], reviewDocs: [], catalogs: { ...st.catalogs, references: [] } }
    renderScreen(<Dashboard />)
    expect(await screen.findByText('Todo en orden')).toBeInTheDocument()
    expect(screen.getByText('Nada pendiente')).toBeInTheDocument()
    expect(screen.getByText('Existencias suficientes')).toBeInTheDocument()
    saved.state = null
  })
})
