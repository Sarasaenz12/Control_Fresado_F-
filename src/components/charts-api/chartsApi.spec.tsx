import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { ChartBuilderFromApi, MyChartsFromApi } from '.'

const toast = vi.fn()
const go = vi.fn()
vi.mock('../../store/store', async (original) => ({
  ...(await original<typeof import('../../store/store')>()),
  useApp: () => ({ toast }),
  go: (to: string) => go(to),
}))
vi.mock('../charts', () => ({
  ChartCard: ({ title, subtitle, action, children }: { title: string; subtitle: string; action: React.ReactNode; children: React.ReactNode }) => (
    <section aria-label={title}>
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {action}
      {children}
    </section>
  ),
  SimpleChart: ({ data, type }: { data: { label: string; value: number }[]; type: string }) => (
    <p data-testid="chart">
      {type}: {data.map((d) => `${d.label}=${d.value}`).join(' ')}
    </p>
  ),
}))

const saved: { wb: { sheets: { name: string; rows: unknown[] }[] }; name: string }[] = []
vi.mock('../../services/spreadsheet', async (orig) => ({
  ...(await orig<object>()),
  saveWorkbook: vi.fn(async (wb: (typeof saved)[number]['wb'], name: string) => {
    saved.push({ wb, name })
  }),
}))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const consolidated = {
  from: '2026-01-01',
  to: '2026-12-19',
  total: 4,
  byDay: [],
  byMonth: [{ key: '2026-12', pieces: 4 }],
  byArea: [{ key: 'LAB', pieces: 4 }],
  byMaterial: [{ key: 'Zirconio', pieces: 4 }],
  byProcedure: [{ key: 'Corona', pieces: 4 }],
}
const stock = {
  totals: { available: 3, inUse: 0, retired: 0 },
  items: [
    {
      referenceId: 'r1',
      name: '98×18 A2',
      material: 'Zirconio',
      brand: 'X',
      discType: 'ST',
      available: 3,
      inUse: 0,
      retired: 0,
      minStock: null,
      lowStock: false,
    },
  ],
}

let charts: Record<string, unknown>[]
let fail = false
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  charts = [{ id: 'c1', name: 'Por área', metric: 'VALID_PIECES', dimension: 'AREA', chartType: 'PIE', createdAt: '', updatedAt: '' }]
  fail = false
  fetchMock = vi.fn(async (req: Request) => {
    const { pathname } = new URL(req.url)
    if (pathname === '/api/reports/consolidated') return json(200, consolidated)
    if (pathname === '/api/reports/inventory/stock') return json(200, stock)
    if (fail && req.method !== 'GET') return json(422, { status: 422, code: 'CHART_INVALID_DIMENSION', message: 'Esa agrupación no está disponible.' })
    if (req.method === 'GET') return json(200, charts)
    if (req.method === 'DELETE') {
      charts = charts.filter((c) => !pathname.endsWith(c.id as string))
      return new Response(null, { status: 204 })
    }
    const body = await req.clone().json()
    const saved = { ...(charts.find((c) => pathname.endsWith(c.id as string)) ?? { id: 'nueva' }), ...body }
    charts = [saved, ...charts.filter((c) => c.id !== saved.id)]
    return json(req.method === 'POST' ? 201 : 200, saved)
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
  go.mockReset()
})

describe('MyChartsFromApi', () => {
  it('muestra cada gráfica con las cifras del servidor, edita y elimina', async () => {
    const { user } = renderWithQueries(<MyChartsFromApi />)
    expect(await screen.findByText('pie: Laboratorio=4')).toBeInTheDocument()
    expect(screen.getByText('Piezas válidas · por área')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Periodo'), { target: { value: '30' } })
    await user.click(screen.getByRole('button', { name: 'Editar Por área' }))
    expect(go).toHaveBeenCalledWith('/graficas/c1')
    await user.click(screen.getByRole('button', { name: 'Eliminar Por área' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Gráfica eliminada' })))
    expect(await screen.findByText('Aún no tienes gráficas')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Nueva gráfica' })[0])
    expect(go).toHaveBeenCalledWith('/graficas/nueva')
  })

  it('exporta a Excel los mismos datos que muestra la gráfica, con el periodo en el nombre', async () => {
    saved.length = 0
    const { user } = renderWithQueries(<MyChartsFromApi />)
    expect(await screen.findByText('pie: Laboratorio=4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Exportar Por área a Excel' }))
    await vi.waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0].wb.sheets).toEqual([
      {
        name: 'Por área',
        rows: [
          { Área: 'Laboratorio', Piezas: 4 },
          { Área: 'Total', Piezas: 4 },
        ],
      },
    ])
    expect(saved[0].name).toMatch(/^Por_área_\d{4}-01-01_\d{4}-\d{2}-\d{2}\.xlsx$/)
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Excel generado' }))
  })

  it('si no se puede eliminar lo dice', async () => {
    fail = true
    const { user } = renderWithQueries(<MyChartsFromApi />)
    await user.click(await screen.findByRole('button', { name: 'Eliminar Por área' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudo eliminar' })))
  })
})

describe('ChartBuilderFromApi', () => {
  it('arma una nueva: al cambiar a discos disponibles la agrupación se corrige; guarda y abre la gráfica', async () => {
    const { user } = renderWithQueries(<ChartBuilderFromApi />)
    expect(await screen.findByText('bar: dic 2026=4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Discos disponibles (ahora)' }))
    expect(await screen.findByText('bar: Zirconio 98×18 A2=3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Referencia' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByLabelText('Periodo')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Material' }))
    await user.click(screen.getByRole('button', { name: /Dona/ }))
    expect(await screen.findByText('donut: Zirconio=3')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Nombre de la gráfica/))
    expect(screen.getByText('Escribe un nombre.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await user.type(screen.getByLabelText(/Nombre de la gráfica/), 'Stock por material')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/graficas/nueva'))
    const post = fetchMock.mock.calls.find(([r]) => r.method === 'POST')![0] as Request
    expect(await post.json()).toEqual({ name: 'Stock por material', metric: 'AVAILABLE_DISCS', dimension: 'MATERIAL', chartType: 'DONUT' })
    expect(screen.getByRole('button', { name: 'Guardada' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Mis gráficas' }))
    expect(go).toHaveBeenCalledWith('/graficas')
  })

  it('edita una existente (PATCH) y avisa si el servidor la rechaza', async () => {
    const { user } = renderWithQueries(<ChartBuilderFromApi id="c1" />)
    expect(await screen.findByDisplayValue('Por área')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardada' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Procedimiento' }))
    expect(await screen.findByText('pie: Corona=4')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Periodo'), { target: { value: '90' } })
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Gráfica guardada' })))
    expect(fetchMock.mock.calls.some(([r]) => r.method === 'PATCH' && new URL(r.url).pathname === '/api/charts/c1')).toBe(true)
    expect(go).not.toHaveBeenCalled()

    fail = true
    await user.click(screen.getByRole('button', { name: 'Mes' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudo guardar' })))
  })

  it('una gráfica que no existe lo dice y vuelve a la lista', async () => {
    const { user } = renderWithQueries(<ChartBuilderFromApi id="otra" />)
    expect(await screen.findByText('La gráfica no existe')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Volver a Mis gráficas' }))
    expect(go).toHaveBeenCalledWith('/graficas')
  })
})
