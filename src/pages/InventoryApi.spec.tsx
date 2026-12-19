import { afterEach, describe, expect, it, vi } from 'vitest'
import { configure, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderScreen } from '../test/render'
import { InventoryPage } from './Inventory'

// Inventario con VITE_DATA_SOURCE=api: ingresos y facturas se leen y escriben en el servidor (simulado con fetch).
vi.mock('../services/dataSource', () => ({ USE_API: true }))
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

// La página carga primero el almacén y luego consulta al servidor: con toda la suite en marcha, 1 s de espera no siempre alcanza.
configure({ asyncUtilTimeout: 5000 })

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const ref = { id: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'Marca X', discType: 'Multicapa', minStock: null, code: null, active: true }

function serve() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'POST' && path.endsWith('/return'))
        return json(201, { discId: 'd9', number: '#231', status: 'AVAILABLE', outcome: 'REUSABLE', endDate: '2026-12-19' })
      if (req.method === 'POST' && path.endsWith('/delivery'))
        return json(201, { discId: 'd1', number: '#230', status: 'IN_USE', recipient: 'Edgar', deliveredAt: '2026-12-19T10:00:00Z' })
      if (req.method === 'POST') {
        const b = await req.json()
        return json(201, { id: 'n1', ...b, total: 2, items: [], attachment: null })
      }
      if (path === '/api/inventory/stock')
        return json(200, [
          {
            referenceId: 'r1',
            name: '98×18 A2',
            material: 'Zirconio',
            brand: 'Marca X',
            discType: 'Multicapa',
            available: 1,
            inUse: 0,
            retired: 0,
            minStock: null,
            lowStock: false,
          },
        ])
      if (path === '/api/discs' && new URL(req.url).searchParams.get('status') === 'RETIRED')
        return json(200, [{ id: 'd8', number: '#150', status: 'RETIRED', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' }])
      if (path === '/api/discs' && new URL(req.url).searchParams.get('status') === 'IN_USE')
        return json(200, [{ id: 'd9', number: '#231', status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' }])
      if (path === '/api/discs')
        return json(200, [{ id: 'd1', number: '#230', status: 'AVAILABLE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' }])
      if (path === '/api/reports/inventory/movements')
        return json(200, {
          total: 1,
          byType: { INTAKE: 2, DELIVERY: 0, RETURN: 0 },
          items: [
            { date: '2026-12-18', type: 'INTAKE', discNumber: null, reference: '98×18 A2', material: 'Zirconio', quantity: 2, detail: 'Dental Sur · F-121' },
          ],
        })
      if (path === '/api/users') return json(200, [{ id: 'u1', name: 'Edgar', email: 'e', role: 'TECHNICIAN', active: true }])
      if (path === '/api/inventory/references') return json(200, [ref])
      if (path === '/api/inventory/intakes') return json(200, [{ id: 'i1', supplier: 'Dental Sur', invoiceNumber: 'F-120', date: '2026-12-18', total: 3 }])
      return json(200, [])
    }),
  )
}
const page = (tab?: string) =>
  renderScreen(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <InventoryPage tab={tab} />
    </QueryClientProvider>,
  )

afterEach(() => vi.unstubAllGlobals())

describe('InventoryPage con la API', () => {
  it('la pestaña de facturas lista los ingresos del servidor', async () => {
    serve()
    page('facturas')
    expect((await screen.findAllByText('F-120')).length).toBeGreaterThan(0)
  })

  it('registrar ingreso usa el formulario del servidor y avisa al terminar', async () => {
    serve()
    const { user } = page()
    await user.click(await screen.findByRole('button', { name: 'Registrar ingreso' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: /98×18 A2/ })
    await user.type(within(dialog).getByLabelText(/^Proveedor/), 'Dental Sur')
    await user.type(within(dialog).getByLabelText(/^Número de factura/), 'F-121')
    await user.selectOptions(dialog.querySelectorAll('select')[0], 'r1')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar 1 disco' }))
    expect(await screen.findByText('Ingreso registrado: 2 discos')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('entregar disco usa el formulario del servidor y avisa a quién se entregó', async () => {
    serve()
    const { user } = page()
    await user.click(await screen.findByRole('button', { name: 'Entregar disco' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByRole('button', { name: /98×18 A2/ }))
    await user.click(await within(dialog).findByRole('radio', { name: '#230' }))
    await within(dialog).findByRole('option', { name: 'Edgar' })
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar entrega' }))
    expect(await screen.findByText('Entregado a Edgar: disco #230')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('la pestaña de discos en uso viene del servidor y registra la devolución', async () => {
    serve()
    const { user } = page('uso')
    await user.click((await screen.findAllByRole('button', { name: 'Registrar devolución del disco #231' }))[0])
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: /Reutilizable/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Registrar devolución' }))
    expect(await screen.findByText('Disco #231 vuelve a disponibles con el mismo número.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('el botón general de devolución abre la búsqueda del disco en uso', async () => {
    serve()
    const { user } = page()
    await user.click(await screen.findByRole('button', { name: 'Registrar devolución' }))
    expect(await screen.findByLabelText('Buscar disco')).toBeInTheDocument()
  })

  it('los KPI salen de las existencias del servidor y Retirados abre la lista del servidor', async () => {
    serve()
    const { user } = page()
    expect(await screen.findByText('Existencias suficientes')).toBeInTheDocument()
    await user.click(screen.getByText('Terminados o eliminados'))
    expect((await screen.findAllByText('#150')).length).toBeGreaterThan(0)
    expect(screen.getByText('1 disco(s) retirados')).toBeInTheDocument()
  })

  it('la pestaña de movimientos viene del servidor', async () => {
    serve()
    page('movimientos')
    expect((await screen.findAllByText('Dental Sur · F-121')).length).toBeGreaterThan(0)
  })
})
