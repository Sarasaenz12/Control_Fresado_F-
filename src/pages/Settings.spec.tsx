import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../test/render'
import { SettingsPage } from './Settings'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

describe('SettingsPage', () => {
  it('arranca en catálogos y una pestaña desconocida también', async () => {
    renderScreen(<SettingsPage tab="otra" />)
    expect(await screen.findByText('Configuración')).toBeInTheDocument()
    expect(screen.getAllByText('Tipos de procedimiento').length).toBeGreaterThan(0)
  })

  it('abre la pestaña general desde la ruta', async () => {
    renderScreen(<SettingsPage tab="general" />)
    expect(await screen.findByText('Preferencias de visualización')).toBeInTheDocument()
  })

  it('las pestañas cambian la ruta', async () => {
    const { user } = renderScreen(<SettingsPage />)
    await user.click(await screen.findByRole('button', { name: /^General/ }))
    expect(location.hash).toBe('#/configuracion?tab=general')
    await user.click(screen.getByRole('button', { name: /^Catálogos/ }))
    expect(location.hash).toBe('#/configuracion')
  })
})
