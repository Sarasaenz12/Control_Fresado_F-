import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { HomeFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))
// Recharts necesita medidas que jsdom no tiene: aquí basta con saber qué datos recibe el gráfico.
vi.mock('../charts', () => ({
  ChartCard: ({ title, action, children }: { title: string; action: React.ReactNode; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {action}
      {children}
    </section>
  ),
  SimpleChart: ({ data }: { data: { label: string; value: number }[] }) => <p data-testid="chart">{data.map((d) => `${d.label}=${d.value}`).join(' ')}</p>,
}))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const overview = (toVerify: object[], counts: object = {}) => ({
  counts: { PENDING: 0, PARTIAL: 0, DISCREPANCIES: 0, COMPLETE: 0, NOT_REQUIRED: 0, ...counts },
  toVerify,
})
const toVerify = (id: string) => ({
  orderId: id,
  orderNumber: `000${id}`,
  client: 'Clínica Demo',
  area: 'LAB',
  receivedAt: '2026-12-19T10:00:00Z',
  status: 'PENDING',
  requested: 2,
  valid: 1,
  percent: 50,
})
const consolidated = {
  from: '2026-11-20',
  to: '2026-12-19',
  total: 5,
  byDay: [
    { key: '2026-12-14', pieces: 2 },
    { key: '2026-12-15', pieces: 3 },
  ],
  byMonth: [{ key: '2026-12', pieces: 5 }],
  byArea: [],
  byMaterial: [],
  byProcedure: [],
}
const stockRow = (id: string, available: number, lowStock: boolean) => ({
  referenceId: id,
  name: '98×18 A2',
  material: 'Zirconio',
  brand: 'B',
  discType: 'T',
  available,
  inUse: 0,
  retired: 0,
  minStock: null,
  lowStock,
})

const emptyBoard = { RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [] }
const boardCard = (orderId: string, orderNumber: string, dueDate: string) => ({
  orderId,
  orderNumber,
  client: 'Clínica Demo',
  area: 'LAB',
  priority: 'NORMAL',
  receivedAt: '2026-12-01T10:00:00Z',
  dueDate,
  procedureId: `${orderId}-p`,
  workType: 'Corona',
  pieces: 1,
  authorization: 'AUTHORIZED',
  blocked: false,
})

function server(routes: Record<string, unknown>) {
  // Sin tablero declarado, uno vacío: el Inicio lo usa para las órdenes atrasadas.
  routes = { 'GET /api/production/board': emptyBoard, ...routes }
  const fetchMock = vi.fn(async (req: Request) => {
    const body = routes[`${req.method} ${new URL(req.url).pathname}`]
    if (body === undefined) return json(200, [])
    return body instanceof Response ? body : json(200, body)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

describe('HomeFromApi', () => {
  it('muestra indicadores, pendientes y el gráfico; el periodo y la agrupación cambian el gráfico', async () => {
    const fetchMock = server({
      'GET /api/verification/overview': overview([toVerify('1'), toVerify('2'), toVerify('3'), toVerify('4')], { PENDING: 3, PARTIAL: 1 }),
      'GET /api/discrepancies': [
        { orderId: 'o9', orderNumber: '00009', client: 'Consultorio Demo', workType: 'Corona', difference: -1 },
        { orderId: 'o9', orderNumber: '00009', client: 'Consultorio Demo', workType: 'Puente', difference: 2 },
      ],
      'GET /api/order-documents/pending': [{ id: 'doc1' }],
      'GET /api/inventory/stock': [stockRow('r1', 0, true), stockRow('r2', 2, true), stockRow('r3', 9, false)],
      'GET /api/reports/consolidated': consolidated,
    })
    const { user } = renderWithQueries(<HomeFromApi name="Camila Demo" />)
    expect(screen.getByRole('heading', { name: /, Camila$/ })).toBeInTheDocument()
    expect(await screen.findByText('1 a medias')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Por verificar/ })).toHaveTextContent(/Por verificar\s*4/)
    expect(await screen.findByText('00009 · Consultorio Demo')).toBeInTheDocument()
    expect(screen.getByText('Corona: falta 1 · Puente: sobran 2')).toBeInTheDocument()
    expect(screen.getByText('1 documento(s) sin asociar')).toBeInTheDocument()
    expect(screen.getAllByText('1 de 2 pieza(s) válidas')).toHaveLength(3)
    expect(screen.getByText('1 agotada(s) · 1 con stock bajo')).toBeInTheDocument()
    expect(screen.getByText('Agotada')).toBeInTheDocument()
    expect(screen.getByText('Ver todo')).toHaveAttribute('href', '#/ordenes')
    expect(await screen.findByTestId('chart')).toHaveTextContent('Sem. 14/12=5')
    await user.click(screen.getByRole('button', { name: 'Día' }))
    expect(screen.getByTestId('chart')).toHaveTextContent('14/12=2 15/12=3')
    await user.selectOptions(screen.getByLabelText('Periodo'), 'anio')
    await vi.waitFor(() => expect(fetchMock.mock.calls.some(([r]) => new URL((r as Request).url).searchParams.get('from')?.endsWith('-01-01'))).toBe(true))
  })

  it('avisa las órdenes atrasadas (compromiso vencido y sin entregar), la más vencida primero', async () => {
    server({
      'GET /api/verification/overview': overview([]),
      'GET /api/reports/consolidated': consolidated,
      'GET /api/production/board': {
        ...emptyBoard,
        RECEIVED: [boardCard('o2', '00002', '2000-01-05')],
        IN_PRODUCTION: [boardCard('o1', '00001', '2000-01-03')],
        DELIVERED: [boardCard('o3', '00003', '2000-01-01')],
      },
    })
    renderWithQueries(<HomeFromApi name="Camila" />)
    const rows = await screen.findAllByText(/^0000[123] · Clínica Demo$/)
    expect(rows.map((r) => r.textContent)).toEqual(['00001 · Clínica Demo', '00002 · Clínica Demo'])
    expect(screen.getAllByText(/^Compromiso .* · 1 procedimiento\(s\) sin entregar$/)).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Atrasadas · 2' })).toBeInTheDocument()
    expect(rows[0].closest('a')).toHaveAttribute('href', '#/ordenes/o1')
    expect(screen.queryByText('Nada pendiente por ahora.')).not.toBeInTheDocument()
  })

  it('sin nada pendiente lo dice', async () => {
    server({ 'GET /api/verification/overview': overview([]), 'GET /api/reports/consolidated': consolidated })
    renderWithQueries(<HomeFromApi name="Camila" />)
    expect(await screen.findByText('Nada pendiente por ahora.')).toBeInTheDocument()
  })

  it('sincroniza la hoja y avisa lo que trajo, o el error', async () => {
    server({
      'GET /api/verification/overview': overview([]),
      'GET /api/reports/consolidated': consolidated,
      'POST /api/orders/sync': { created: 2, updated: 0, unchanged: 1, beforeCutoff: 0, skipped: [] },
    })
    const { user } = renderWithQueries(<HomeFromApi name="Camila" />)
    await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Hoja sincronizada', body: '2 nueva(s)' })))

    server({ 'POST /api/orders/sync': json(503, { status: 503, code: 'SHEET_UNAVAILABLE', message: 'La hoja no responde.' }) })
    await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudo sincronizar' })))
  })
})
