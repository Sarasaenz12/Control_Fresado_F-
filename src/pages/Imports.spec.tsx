import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import type { AppState } from '../models/types'
import { renderScreen } from '../test/render'
import { ImportsPage } from './Imports'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba) y no guarda nada.
const saved: { state: AppState | null } = { state: null }
vi.mock('../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

describe('ImportsPage', () => {
  it('lista las importaciones realizadas con sus cifras', async () => {
    const seed = buildSeed()
    saved.state = {
      ...seed,
      imports: [
        { id: 'IM1', at: '2026-12-01T10:00:00', source: 'CSV', fileName: 'h.csv', found: 5, valid: 3, duplicates: 1, incomplete: 1, imported: 3, review: 1 },
      ],
    }
    renderScreen(<ImportsPage />)
    expect(await screen.findByText('3 importados')).toBeInTheDocument()
    expect(screen.getByText('1 duplicados')).toBeInTheDocument()
    expect(screen.getByText('1 en revisión')).toBeInTheDocument()
    saved.state = null
  })

  it('sin importaciones lo dice, y abre los dos asistentes', async () => {
    saved.state = { ...buildSeed(), imports: [] }
    const { user } = renderScreen(<ImportsPage embedded />)
    expect(await screen.findByText('Sin importaciones')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Importar fresados' }))
    expect(await screen.findByText('Importar historial de fresados')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cerrar/i }))
    await user.click(screen.getByRole('button', { name: 'Importar inventario' }))
    expect(await screen.findByText('Importar inventario histórico')).toBeInTheDocument()
    saved.state = null
  })
})
