import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { ReportsFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))
vi.mock('../charts', () => ({
  ChartCard: ({ title, subtitle, action, children }: { title: string; subtitle: string; action: React.ReactNode; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {action}
      {children}
    </section>
  ),
  SimpleChart: ({ data }: { data: { label: string; value: number }[] }) => <p data-testid="chart">{data.map((d) => `${d.label}=${d.value}`).join(' ')}</p>,
}))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const consolidated = {
  from: '2026-01-01',
  to: '2026-12-19',
  total: 4,
  byDay: [{ key: '2026-12-14', pieces: 4 }],
  byMonth: [{ key: '2026-12', pieces: 4 }],
  byArea: [
    { key: 'LAB', pieces: 3 },
    { key: 'CLINIC', pieces: 1 },
  ],
  byMaterial: [{ key: 'Zirconio', pieces: 4 }],
  byProcedure: [{ key: 'Corona', pieces: 4 }],
}
const routes: Record<string, unknown> = {
  '/api/reports/consolidated': consolidated,
  '/api/reports/inventory/stock': {
    totals: { available: 5, inUse: 1, retired: 2 },
    items: [
      {
        referenceId: 'r1',
        name: '98×18 A2',
        material: 'Zirconio',
        brand: 'Marca Demo',
        discType: 'ST',
        available: 1,
        inUse: 1,
        retired: 2,
        minStock: 2,
        lowStock: true,
      },
    ],
  },
  '/api/reports/inventory/in-use': {
    total: 1,
    items: [{ discNumber: '#230', reference: '98×18 A2', material: 'Zirconio', recipient: 'Edgar', since: '2026-12-10', days: 9 }],
  },
  '/api/reports/inventory/movements': {
    total: 1,
    byType: { INTAKE: 1, DELIVERY: 0, RETURN: 0 },
    items: [{ date: '2026-12-01', type: 'INTAKE', discNumber: null, reference: '98×18 A2', material: 'Zirconio', quantity: 5, detail: 'Proveedor Demo · F-1' }],
  },
  '/api/reports/inventory/usage-times': {
    uses: 1,
    averageDays: 6,
    byMaterial: [{ material: 'Zirconio', uses: 1, averageDays: 6 }],
    items: [
      {
        discNumber: null,
        reference: '98×18 A2',
        material: 'Zirconio',
        recipient: 'Edgar',
        startedOn: '2026-12-01',
        endedOn: '2026-12-07',
        days: 6,
        outcome: 'EXHAUSTED',
      },
    ],
  },
  '/api/inventory/catalogs/materials': [
    { id: 'm1', name: 'Zirconio', active: true },
    { id: 'm2', name: 'PMMA', active: true },
  ],
  '/api/inventory/references': [
    {
      id: 'r1',
      name: '98×18 A2',
      diameter: 98,
      height: 18,
      material: 'Zirconio',
      brand: 'Marca Demo',
      discType: 'Multicapa',
      minStock: null,
      code: null,
      active: true,
    },
    {
      id: 'r2',
      name: '98×14 B1',
      diameter: 98,
      height: 14,
      material: 'PMMA',
      brand: 'Marca Demo',
      discType: 'Monocapa',
      minStock: null,
      code: null,
      active: true,
    },
  ],
  '/api/reports/inventory/purchases': {
    invoices: 1,
    discs: 5,
    suppliers: [{ supplier: 'Proveedor Demo', invoices: 1, discs: 5, lines: [{ reference: '98×18 A2', material: 'Zirconio', quantity: 5 }] }],
  },
}

let fetchMock: ReturnType<typeof vi.fn>
const clicked: string[] = []
beforeEach(() => {
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push(this.download)
  })
  fetchMock = vi.fn(async (req: Request) => {
    const path = new URL(req.url).pathname
    if (path.endsWith('/export')) return new Response(new Blob(['xlsx']), { status: 200 })
    return routes[path] === undefined ? json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' }) : json(200, routes[path])
  })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  toast.mockReset()
})

const open = async (user: ReturnType<typeof renderWithQueries>['user'], label: string) => user.click(screen.getByRole('button', { name: label }))

describe('ReportsFromApi', () => {
  it('recorre los reportes de producción: total, gráfico por periodo y agrupaciones con su porcentaje', async () => {
    const { user } = renderWithQueries(<ReportsFromApi />)
    expect(await screen.findByTestId('chart')).toHaveTextContent('dic 2026=4')
    await user.click(screen.getByRole('button', { name: 'Día' }))
    expect(screen.getByTestId('chart')).toHaveTextContent('14/12=4')
    await open(user, 'Por área')
    expect(await screen.findByText('Piezas válidas por área')).toBeInTheDocument()
    expect(screen.getByTestId('chart')).toHaveTextContent('Laboratorio=3 Clínica=1')
    expect(screen.getAllByText('75%').length).toBeGreaterThan(0)
    await open(user, 'Por material')
    expect(await screen.findByText('Piezas válidas por material')).toBeInTheDocument()
    await open(user, 'Por procedimiento')
    expect(await screen.findByText('Piezas válidas por procedimiento')).toBeInTheDocument()
    expect(screen.getByTestId('chart')).toHaveTextContent('Corona=4')
  })

  it('recorre los reportes de inventario', async () => {
    const { user } = renderWithQueries(<ReportsFromApi />)
    await open(user, 'Existencias')
    expect(await screen.findAllByText('Marca Demo')).not.toHaveLength(0)
    expect(screen.getByText('Estado de ahora')).toBeInTheDocument()
    await open(user, 'Discos en uso')
    expect(await screen.findAllByText('#230')).not.toHaveLength(0)
    await open(user, 'Movimientos')
    expect(await screen.findAllByText('Proveedor Demo · F-1')).not.toHaveLength(0)
    await open(user, 'Tiempos de uso')
    expect(await screen.findByText('Usos terminados')).toBeInTheDocument()
    expect(screen.getAllByText('Agotado')).not.toHaveLength(0)
    await open(user, 'Compras por proveedor')
    expect(await screen.findByText('Discos comprados')).toBeInTheDocument()
    expect(screen.getByText(/1 factura\(s\) · 5 disco\(s\)/)).toBeInTheDocument()
  })

  it('los de inventario se filtran por material y referencia, también en el Excel; los de producción no tienen esos filtros', async () => {
    const { user } = renderWithQueries(<ReportsFromApi />)
    await screen.findByTestId('chart')
    expect(screen.queryByLabelText('Material')).not.toBeInTheDocument()
    await open(user, 'Movimientos')
    await user.selectOptions(await screen.findByLabelText('Material'), 'PMMA')
    // Con un material elegido, solo se ofrecen sus referencias.
    expect(within(screen.getByLabelText('Referencia')).queryByText(/98×18 A2/)).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Referencia'), 'PMMA · 98×14 B1')
    const last = (path: string) =>
      fetchMock.mock.calls
        .map(([r]) => new URL((r as Request).url))
        .filter((u) => u.pathname === path)
        .at(-1)?.searchParams
    await vi.waitFor(() => expect(last('/api/reports/inventory/movements')?.get('referenceId')).toBe('r2'))
    expect(last('/api/reports/inventory/movements')?.get('materialId')).toBe('m2')
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    await vi.waitFor(() => expect(last('/api/reports/inventory/movements/export')?.get('referenceId')).toBe('r2'))
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    await vi.waitFor(() => expect(last('/api/reports/inventory/movements')?.has('materialId')).toBe(false))
  })

  it('cambia el periodo, avisa si no es válido y descarga el Excel del servidor', async () => {
    const { user } = renderWithQueries(<ReportsFromApi />)
    await screen.findByTestId('chart')
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })
    await vi.waitFor(() => expect(fetchMock.mock.calls.some(([r]) => new URL((r as Request).url).searchParams.get('from') === '2026-12-01')).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Excel generado' })))
    expect(fetchMock.mock.calls.some(([r]) => new URL((r as Request).url).pathname === '/api/reports/consolidated/export')).toBe(true)
    expect(clicked.at(-1)).toMatch(/^produccion_2026-12-01_\d{4}-\d{2}-\d{2}\.xlsx$/)

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2027-01-01' } })
    expect(screen.getByText(/«Desde» no puede ser posterior a «Hasta»/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Excel' })).toBeDisabled()
  })

  it('si el Excel falla lo dice; un periodo sin datos lo dice', async () => {
    routes['/api/reports/inventory/purchases'] = { invoices: 0, discs: 0, suppliers: [] }
    fetchMock.mockImplementation(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (path.endsWith('/export')) return json(500, { status: 500, code: 'X', message: 'Falló.' })
      return json(200, routes[path])
    })
    const { user } = renderWithQueries(<ReportsFromApi />)
    await open(user, 'Compras por proveedor')
    expect(await screen.findByText('Sin compras en el periodo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudo generar el Excel' })))
  })
})
