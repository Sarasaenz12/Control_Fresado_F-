import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscrepanciesFromApi, NewReprocessModal, ReprocessesFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const discrepancy = (orderId: string, orderNumber: string, client: string, valid: number, requested = 2) => ({
  orderId,
  orderNumber,
  client,
  area: 'LAB',
  procedureId: `p-${orderId}`,
  workType: 'Corona',
  requested,
  valid,
  difference: valid - requested,
  discrepancy: valid < requested ? 'SHORTAGE' : 'EXCESS',
  detectedAt: null,
})
const reprocess = (id: string, orderNumber: string, reason: string, reverted = false) => ({
  id,
  orderId: `o-${orderNumber}`,
  procedureId: 'p1',
  originalVerificationId: 'v1',
  originalDiscId: 'd0',
  discId: 'd1',
  pieces: 1,
  reason,
  createdById: 'u1',
  createdAt: '2026-12-19T15:30:00.000Z',
  revertedAt: reverted ? '2026-12-19T16:00:00.000Z' : null,
  revertedById: reverted ? 'u1' : null,
  revertReason: reverted ? 'Duplicado' : null,
  orderNumber,
  client: 'Clínica Demo',
  area: 'LAB',
  workType: 'Puente',
})

/** Servidor simulado: `path → cuerpo`; los discos, siempre #228. */
function server(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (path === '/api/discs')
        return json(
          200,
          ['#227', '#228'].map((number, i) => ({ id: `d${i}`, number, status: 'RETIRED', historicalCode: null, referenceId: 'r', reference: '98×18' })),
        )
      const body = routes[path]
      return body instanceof Response ? body : json(200, body ?? [])
    }),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('DiscrepanciesFromApi', () => {
  it('muestra indicadores y discrepancias; filtra, busca y abre la orden', async () => {
    server({ '/api/discrepancies': [discrepancy('o1', '00026', 'Clínica Demo Norte', 1), discrepancy('o2', '00027', 'Consultorio Demo Sur', 3)] })
    const { user } = renderWithQueries(<DiscrepanciesFromApi />)
    expect(screen.getByText('Cargando discrepancias…')).toBeInTheDocument()
    expect((await screen.findAllByText('Falta 1')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sobra 1').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Faltan' }))
    expect(screen.queryAllByText('00027')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Todas' }))
    await user.type(screen.getByPlaceholderText('N.º de orden o cliente…'), 'zzz')
    expect(screen.getByText('Ninguna discrepancia coincide')).toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText('N.º de orden o cliente…'))
    await user.click(screen.getAllByText('00026')[0])
    expect(location.hash).toContain('/ordenes/o1')
  })

  it('las resueltas quedan aparte, con las cantidades que tenían y sus fechas', async () => {
    server({
      '/api/discrepancies': [discrepancy('o1', '00026', 'Clínica Demo Norte', 1)],
      '/api/discrepancies/resolved': [
        { ...discrepancy('o9', '00019', 'Clínica Demo Sur', 1), detectedAt: '2026-12-01T15:00:00.000Z', resolvedAt: '2026-12-02T15:00:00.000Z' },
      ],
    })
    const { user } = renderWithQueries(<DiscrepanciesFromApi />)
    await screen.findAllByText('00026')
    await user.click(screen.getByRole('button', { name: 'Resueltas' }))
    expect((await screen.findAllByText('00019')).length).toBeGreaterThan(0)
    expect(screen.queryAllByText('00026')).toHaveLength(0)
    expect(screen.getByRole('columnheader', { name: 'Resuelta' })).toBeInTheDocument()
    expect(screen.getAllByText(/^02\/12\/2026/).length).toBeGreaterThan(0)
    await user.click(screen.getAllByText('00019')[0])
    expect(location.hash).toBe('#/ordenes/o9?tab=discrepancias')
  })

  it('sin discrepancias lo dice; un error se muestra', async () => {
    server({})
    renderWithQueries(<DiscrepanciesFromApi />)
    expect(await screen.findByText('Sin discrepancias')).toBeInTheDocument()
  })

  it('un error del servidor se muestra', async () => {
    server({ '/api/discrepancies': json(403, { status: 403, code: 'FORBIDDEN', message: 'x' }) })
    renderWithQueries(<DiscrepanciesFromApi />)
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })
})

describe('ReprocessesFromApi', () => {
  it('muestra los vigentes por defecto; filtra por estado, busca y abre la orden', async () => {
    server({ '/api/reprocesses': [reprocess('r2', '00027', 'Color equivocado'), reprocess('r1', '00026', 'Se fracturó', true)] })
    const { user } = renderWithQueries(<ReprocessesFromApi />)
    expect(screen.getByText('Cargando reprocesos…')).toBeInTheDocument()
    expect((await screen.findAllByText('Color equivocado')).length).toBeGreaterThan(0)
    expect(screen.queryAllByText(/Se fracturó/)).toHaveLength(0)
    expect(screen.getAllByText('#228').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Revertidos' }))
    expect(screen.getAllByText('Se fracturó (revertido: Duplicado)').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await user.type(screen.getByPlaceholderText('N.º de orden, cliente o motivo…'), 'color')
    expect(screen.queryAllByText(/Se fracturó/)).toHaveLength(0)
    await user.click(screen.getAllByText('00027')[0])
    expect(location.hash).toContain('/ordenes/o-00027')
  })

  it('sin reprocesos lo dice; sin coincidencias también', async () => {
    server({})
    const { user } = renderWithQueries(<ReprocessesFromApi />)
    expect(await screen.findByText('Sin reprocesos')).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('N.º de orden, cliente o motivo…'), 'x')
    expect(screen.getByText('Sin reprocesos')).toBeInTheDocument()
  })

  it('con reprocesos pero ninguno coincide, lo dice', async () => {
    server({ '/api/reprocesses': [reprocess('r1', '00026', 'Se fracturó', true)] })
    renderWithQueries(<ReprocessesFromApi />)
    expect(await screen.findByText('Ningún reproceso coincide')).toBeInTheDocument()
  })

  it('muestra el disco original y el nuevo, y el periodo filtra lista e indicadores', async () => {
    const recent = { ...reprocess('r2', '00027', 'Color equivocado'), createdAt: new Date().toISOString() }
    server({ '/api/reprocesses': [recent, { ...reprocess('r1', '00026', 'Se fracturó'), createdAt: '2020-01-05T15:00:00.000Z' }] })
    const { user } = renderWithQueries(<ReprocessesFromApi />)
    expect((await screen.findAllByText('00026')).length).toBeGreaterThan(0)
    expect((await screen.findAllByText('#227')).length).toBeGreaterThan(0)
    const kpi = () =>
      screen
        .getAllByText('Vigentes')
        .find((e) => !e.closest('button'))!
        .closest('.card')
    expect(kpi()).toHaveTextContent('2')
    expect(screen.getByLabelText('Agrupar por')).toHaveValue('reason')
    await user.selectOptions(screen.getByLabelText('Agrupar por'), 'month')
    await user.selectOptions(screen.getByLabelText('Periodo'), '30')
    expect(screen.queryAllByText('00026')).toHaveLength(0)
    expect(kpi()).toHaveTextContent('1')
    expect(screen.getAllByText('00027').length).toBeGreaterThan(0)
  })
})

describe('NewReprocessModal', () => {
  const order = (id: string, number: string) => ({ id, number, client: 'Clínica Demo', procedures: [{ workType: 'Corona' }] })
  const milled = { id: 'v1', orderId: 'o1', procedureId: 'p1', discId: 'd1', pieces: 2, revertedAt: null }

  it('se elige la orden y sigue el registro de siempre', async () => {
    server({
      '/api/orders': { items: [order('o1', '00026')], total: 1 },
      '/api/orders/o1/verifications': [milled],
      '/api/orders/o1/verification-status': { lines: [] },
    })
    const { user } = renderWithQueries(<NewReprocessModal onClose={vi.fn()} />)
    await user.type(screen.getByPlaceholderText('N.º de orden o cliente…'), '26')
    await user.click(await screen.findByRole('button', { name: /00026/ }))
    expect(await screen.findByLabelText('Fresado que se repitió')).toBeInTheDocument()
  })

  it('una orden sin fresados verificados lo dice y deja elegir otra', async () => {
    server({ '/api/orders': { items: [order('o2', '00027')], total: 1 }, '/api/orders/o2/verifications': [] })
    const { user } = renderWithQueries(<NewReprocessModal onClose={vi.fn()} />)
    await user.click(await screen.findByRole('button', { name: /00027/ }))
    expect(await screen.findByText(/aún no tiene fresados verificados/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Elegir otra orden' }))
    expect(within(await screen.findByRole('list', { name: 'Órdenes' })).getByText('00027')).toBeInTheDocument()
  })
})
