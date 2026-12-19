import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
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

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const ref = { id: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'Marca X', discType: 'Multicapa', minStock: null, code: null, active: true }

function serve() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'POST') {
        const b = await req.json()
        return json(201, { id: 'n1', ...b, total: 2, items: [], attachment: null })
      }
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
})
