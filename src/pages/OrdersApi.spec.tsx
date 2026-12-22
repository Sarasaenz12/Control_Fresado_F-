import { afterEach, describe, expect, it, vi } from 'vitest'
import { configure, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderScreen } from '../test/render'
import { OrdersPage } from './Orders'
import { OrderDetail } from './OrderDetail'
import { ReviewDetail, ReviewInbox } from './ReviewInbox'
import { VerifyFlow } from './VerifyFlow'
import { DiscrepanciesPage } from './Discrepancies'
import { ReprocessesPage } from './Reprocesses'
import { DiscsPage } from './Discs'
import { Dashboard } from './Dashboard'
import { ReportsPage } from './Reports'
import { ChartBuilder, MyChartsPage } from './ChartBuilder'
import { HistoryPage } from './History'
import { SettingsPage } from './Settings'
import { ProductionPage } from './Production'
import { DiscDetail } from '../components/discs'

// Órdenes con VITE_DATA_SOURCE=api: la lista sale del servidor (simulado con fetch).
vi.mock('../services/dataSource', () => ({ USE_API: true }))
// La pantalla de usuarios marca la cuenta con la sesión abierta; aquí no hay sesión.
vi.mock('../auth/AuthProvider', async (original) => ({ ...(await original<typeof import('../auth/AuthProvider')>()), useAuth: () => ({ user: null }) }))
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
configure({ asyncUtilTimeout: 5000 })

afterEach(() => vi.unstubAllGlobals())

describe('OrdersPage con la API', () => {
  it('muestra la lista del servidor en vez de la local', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [], total: 0 }), { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrdersPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('No hay órdenes pendientes')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/paciente/)).not.toBeInTheDocument()
  })

  it('«Nueva orden» abre el formulario que crea la orden en el servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (req: Request) =>
          new Response(JSON.stringify(new URL(req.url).pathname.endsWith('/orders') ? { items: [], total: 0 } : []), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )
    const { user } = renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrdersPage />
      </QueryClientProvider>,
    )
    await user.click(await screen.findByRole('button', { name: 'Nueva orden' }))
    expect(screen.getByRole('button', { name: 'Crear orden' })).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).getByLabelText('Área')).toHaveValue('')
  })

  it('la ficha de la orden sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ status: 404, code: 'ORDER_NOT_FOUND', message: 'La orden no existe.' }), {
            status: 404,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrderDetail id="zz" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('La orden no existe.')).toBeInTheDocument()
  })

  it('la revisión documental sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReviewInbox />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Bandeja vacía')).toBeInTheDocument()
    expect(screen.getByText('Subir un PDF')).toBeInTheDocument()
  })

  it('la ficha de un documento sale de la bandeja del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReviewDetail id="d1" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Este PDF ya no está en revisión')).toBeInTheDocument()
  })

  it('verificar una orden lleva a su ficha del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ status: 404, code: 'ORDER_NOT_FOUND', message: 'La orden no existe.' }), {
            status: 404,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <VerifyFlow orderId="zz" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('La orden no existe.')).toBeInTheDocument()
  })

  it('discrepancias y reprocesos salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderScreen(
      <QueryClientProvider client={client()}>
        <DiscrepanciesPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sin discrepancias')).toBeInTheDocument()
  })

  it('reprocesos salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReprocessesPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sin reprocesos')).toBeInTheDocument()
  })

  it('discos y su ficha salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderScreen(
      <QueryClientProvider client={client()}>
        <DiscsPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Aún no hay discos numerados')).toBeInTheDocument()
  })

  it('la ficha de un disco sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{"status":404,"code":"DISC_NOT_FOUND","message":"El disco no existe."}', {
            status: 404,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DiscDetail id="d1" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('El disco no existe.')).toBeInTheDocument()
  })

  it('el Inicio sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Dashboard />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('button', { name: 'Sincronizar' })).toBeInTheDocument()
    expect(screen.getByText('Lo que necesita tu atención hoy')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva orden' })).toBeNull()
  })

  it('los reportes salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"status":403,"code":"FORBIDDEN","message":"x"}', { status: 403, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReportsPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Calculados por el servidor con los registros vigentes.')).toBeInTheDocument()
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })

  it('Mis gráficas y su constructor salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { unmount } = renderScreen(
      <QueryClientProvider client={client()}>
        <MyChartsPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Gráficas que armas tú, con las cifras del servidor.')).toBeInTheDocument()
    unmount()
    renderScreen(
      <QueryClientProvider client={client()}>
        <ChartBuilder id="x" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('La gráfica no existe')).toBeInTheDocument()
  })

  it('el historial sale de la bitácora del servidor y tiene la pestaña de producción del día', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        const path = new URL(req.url).pathname
        const body =
          path === '/api/production/history'
            ? { date: '2026-12-19', userId: null, changes: [], byState: {}, reopened: 0 }
            : path === '/api/users'
              ? []
              : { items: [], total: 0 }
        return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
      }),
    )
    const { user } = renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HistoryPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sin eventos')).toBeInTheDocument()
    expect(screen.queryByText('Registros de fresado')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Producción del día' }))
    expect(await screen.findByText('Sin cambios ese día')).toBeInTheDocument()
  })

  it('los catálogos de Configuración salen del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SettingsPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sin opciones')).toBeInTheDocument()
    expect(screen.queryByText('Tipos de procedimiento')).not.toBeInTheDocument()
  })

  it('Configuración tiene la pestaña de usuarios, que sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SettingsPage tab="usuarios" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Sin usuarios')).toBeInTheDocument()
  })

  it('el tablero de producción sale del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )
    renderScreen(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ProductionPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Nada en producción')).toBeInTheDocument()
  })
})
