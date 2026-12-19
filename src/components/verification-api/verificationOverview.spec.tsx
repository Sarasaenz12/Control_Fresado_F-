import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscrepanciesFromApi, ReprocessesFromApi } from '.'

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
})
const reprocess = (id: string, orderNumber: string, reason: string, reverted = false) => ({
  id,
  orderId: `o-${orderNumber}`,
  procedureId: 'p1',
  originalVerificationId: 'v1',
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
      if (path === '/api/discs') return json(200, [{ id: 'd1', number: '#228', status: 'RETIRED', historicalCode: null, referenceId: 'r', reference: '98×18' }])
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
})
