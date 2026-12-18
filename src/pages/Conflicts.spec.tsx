import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import type { AppState, Conflict } from '../models/types'
import { renderScreen } from '../test/render'
import { ConflictsPage } from './Conflicts'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba) y no guarda nada.
const saved: { state: AppState | null } = { state: null }
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

/** Semilla con dos conflictos abiertos sobre la misma orden. */
function withConflicts(): AppState {
  const st = buildSeed()
  const o = st.orders[0]
  const base = { orderId: o.id, createdAt: '2026-12-01T10:00:00', status: 'abierto' as const }
  const conflicts: Conflict[] = [
    { ...base, id: 'CF-1', field: `Procedimiento ${o.lines[0].id}: cantidad`, local: 'Local A', remote: 'Remota A' },
    { ...base, id: 'CF-2', field: `Procedimiento ${o.lines[0].id}: color`, local: 'Local B', remote: 'Remota B' },
  ]
  return { ...st, conflicts }
}

describe('ConflictsPage', () => {
  it('sin conflictos explica cómo aparecen', async () => {
    saved.state = null
    renderScreen(<ConflictsPage />)
    expect(await screen.findByText('No hay conflictos pendientes')).toBeInTheDocument()
    expect(screen.queryByText('Resueltos')).not.toBeInTheDocument()
  })

  it('muestra ambas versiones y resuelve conservando local o usando remota', async () => {
    saved.state = withConflicts()
    const { user } = renderScreen(<ConflictsPage />)
    expect(await screen.findByText('Local A')).toBeInTheDocument()
    expect(screen.getByText('Remota B')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Conservar local' })[0])
    expect(await screen.findByText('Se conservó la versión local')).toBeInTheDocument()
    expect(screen.getByText('Resueltos')).toBeInTheDocument()
    expect(screen.getByText('Local conservada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Usar remota' }))
    expect(await screen.findByText('Se aplicó la versión remota')).toBeInTheDocument()
    expect(screen.getByText('Remota aplicada')).toBeInTheDocument()
    expect(screen.getByText('No hay conflictos pendientes')).toBeInTheDocument()
    saved.state = null
  })
})
