import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'

// Con el servidor (API) y la sesión simulada: el rol se cambia en cada prueba.
vi.mock('./services/dataSource', () => ({ USE_API: true }))
vi.mock('./services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
const session = vi.hoisted(() => ({ role: 'TECHNICIAN' as 'ADMIN' | 'RECEPTION' | 'TECHNICIAN', logout: async () => undefined }))
vi.mock('./auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'u2', name: 'Edgar Ruiz', email: 'edgar@lab.test', role: session.role },
    logout: session.logout,
  }),
}))

const emptyBoard = { RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [] }
/** Servidor sin datos: el tablero vacío, los contadores en cero y listas vacías para el menú y la campana. */
const EMPTY: Record<string, unknown> = {
  '/api/order-stages/PENDING/orders': { items: [], total: 0 },
  '/api/orders': { items: [], total: 0 },
  '/api/production/board': emptyBoard,
  '/api/order-stages': { PENDING: 0, REVIEW: 0 },
}
const stubBoard = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (req: Request) =>
        new Response(JSON.stringify(EMPTY[new URL(req.url).pathname] ?? []), { status: 200, headers: { 'content-type': 'application/json' } }),
    ),
  )

const openAt = (hash: string) => {
  window.location.hash = hash
  // Como en `main.tsx`: el cliente de consultas envuelve la app.
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <App />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  session.role = 'TECHNICIAN'
  window.location.hash = ''
})

describe('App para el laboratorio (Edgar)', () => {
  it('entra directo al tablero, sin el menú de la administración', async () => {
    stubBoard()
    openAt('#/')
    expect(await screen.findByText('Nada en producción')).toBeInTheDocument()
    expect(screen.getByText('Edgar Ruiz')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Inventario/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Órdenes/ })).not.toBeInTheDocument()
  })

  it('una ruta de la administración muestra «Sin acceso» y lleva al tablero', async () => {
    stubBoard()
    openAt('#/inventario')
    expect(await screen.findByText('Sin acceso')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ir al tablero' }))
    expect(await screen.findByText('Nada en producción')).toBeInTheDocument()
  })

  it('cierra sesión desde su barra', async () => {
    stubBoard()
    const logout = vi.fn(async () => undefined)
    session.logout = logout
    openAt('#/produccion')
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    await act(async () => undefined)
    expect(logout).toHaveBeenCalled()
  })
})

describe('App para la recepción (Leidy)', () => {
  it('entra a las órdenes y su menú solo tiene lo suyo', async () => {
    session.role = 'RECEPTION'
    stubBoard()
    openAt('#/')
    expect(await screen.findByRole('heading', { name: 'Órdenes' }, { timeout: 5000 })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/ordenes')
    const menu = [...document.querySelectorAll('aside a')].map((a) => a.textContent)
    expect(menu).toEqual(['Órdenes', 'Producción', 'Pagos', 'Clientes'])
    expect(screen.getByRole('button', { name: 'Nueva orden' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Por revisar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Revisión documental/ })).not.toBeInTheDocument()
    // A lo que no puede ver, ni se le pregunta al servidor.
    const asked = vi.mocked(fetch).mock.calls.map(([r]) => new URL((r as Request).url).pathname)
    expect(asked.filter((p) => /discrepancies|stock|order-documents|discs/.test(p))).toEqual([])
  })

  it('una pantalla de Camila dice «Sin acceso»', async () => {
    session.role = 'RECEPTION'
    stubBoard()
    openAt('#/inventario')
    expect(await screen.findByText('Sin acceso', {}, { timeout: 5000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ir a las órdenes' }))
    expect(window.location.hash).toBe('#/ordenes')
  })
})

describe('App para la administración (Camila)', () => {
  it('conserva el menú completo, con el tablero incluido', async () => {
    session.role = 'ADMIN'
    stubBoard()
    openAt('#/produccion')
    // La administración monta la app completa (menú y pantallas): con la suite entera en paralelo puede pasar de 1 s.
    expect(await screen.findByText('Nada en producción', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Inventario/ }).length).toBeGreaterThan(0)
  })
})
