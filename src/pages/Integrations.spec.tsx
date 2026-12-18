import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { useApp } from '../store/store'
import { renderScreen } from '../test/render'
import { IntegrationsPage } from './Integrations'

// Sin IndexedDB ni esperas: la semilla ficticia trae cambios en espera (uno falla la primera vez).
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
vi.mock('../services/wait', () => ({ wait: async () => undefined }))

/** Botón de apoyo para cortar la conexión, como lo hace el indicador de estado. */
function GoOffline() {
  const { act } = useApp()
  return <button onClick={() => act.setOnline(false)}>Cortar conexión</button>
}

describe('IntegrationsPage', () => {
  it('muestra los cambios en espera y los aplica al sincronizar, con su error y reintento', async () => {
    const { user } = renderScreen(<IntegrationsPage />)
    const pending = await screen.findByText('Cambios en espera en Google Sheets')
    const card = pending.closest('.card') as HTMLElement
    expect(within(card).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(within(card).getByText(/^Cambio de pago en /)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sincronizar ahora' }))
    expect(await screen.findByText('Sincronización con errores')).toBeInTheDocument()
    expect(screen.getByText('Falló · reintentar')).toBeInTheDocument()
    expect(screen.getAllByText(/1 error\(es\)/).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Todo sincronizado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Simular actividad externa' }))
    expect(screen.queryByText('Todo sincronizado')).not.toBeInTheDocument()
    await user.click(screen.getByText('Pendientes de revisión'))
    expect(location.hash).toBe('#/ordenes/revision')
  })

  it('prueba, desconecta y avisa sin conexión', async () => {
    const { user } = renderScreen(
      <>
        <GoOffline />
        <IntegrationsPage embedded />
      </>,
    )
    const sheets = (await screen.findByText('Google Sheets')).closest('.card') as HTMLElement
    expect(within(sheets).getByText('Conectado (simulado)')).toBeInTheDocument()
    await user.click(within(sheets).getByRole('button', { name: 'Probar conexión' }))
    expect(await within(sheets).findByText(/^Conexión simulada correcta/)).toBeInTheDocument()
    await user.click(within(sheets).getByRole('switch', { name: 'Conectar Google Sheets' }))
    expect(within(sheets).getByText('Desconectado')).toBeInTheDocument()
    await user.click(within(sheets).getByRole('button', { name: 'Probar conexión' }))
    expect(await within(sheets).findByText(/^No fue posible conectar/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cortar conexión' }))
    expect(await screen.findByText(/requieren conexión/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sincronizar ahora' })).toBeDisabled()
    expect(within(screen.getByText('Google Apps Script').closest('.card') as HTMLElement).getByText('Sin conexión')).toBeInTheDocument()
  })
})
