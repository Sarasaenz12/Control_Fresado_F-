import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { HistoryFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const entry = (id: string, over: object = {}) => ({
  id,
  occurredAt: '2026-12-19T15:00:00.000Z',
  actorId: 'u1',
  actorName: 'Camila',
  action: 'DISC_DELIVERED',
  entity: 'Disc',
  entityId: 'd1',
  before: { status: 'AVAILABLE' },
  after: { status: 'IN_USE' },
  reason: null,
  ...over,
})

/** Servidor simulado de la bitácora: responde la página pedida y guarda cada consulta para revisarla. */
function server(page: (q: URLSearchParams) => unknown) {
  const fetchMock = vi.fn(async (req: Request) => {
    const url = new URL(req.url)
    if (url.pathname !== '/api/audit') return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    return json(200, page(url.searchParams))
  })
  vi.stubGlobal('fetch', fetchMock)
  // La última consulta a la bitácora (la pantalla también pide los usuarios, para los nombres).
  return () =>
    new URL(
      (fetchMock.mock.calls as unknown as [Request][])
        .map(([r]) => r.url)
        .filter((u) => new URL(u).pathname === '/api/audit')
        .at(-1)!,
    ).searchParams
}

afterEach(() => vi.unstubAllGlobals())

describe('HistoryFromApi', () => {
  it('muestra cada entrada con su acción, quién la hizo, el registro, el motivo y lo que cambió', async () => {
    server(() => ({
      items: [
        entry('a'),
        entry('b', { actorName: null, action: 'VERIFICATION_REVERTED', entity: 'Verification', reason: 'Disco equivocado', before: null, after: null }),
      ],
      total: 2,
    }))
    renderWithQueries(<HistoryFromApi />)
    await screen.findByText('Camila')
    const timeline = within(screen.getByRole('list'))
    expect(timeline.getByText('Disco entregado')).toBeInTheDocument()
    expect(timeline.getByText('Disponible')).toBeInTheDocument()
    expect(timeline.getByText('En uso')).toBeInTheDocument()
    expect(timeline.getByText('Verificación revertida')).toBeInTheDocument()
    expect(timeline.getByText('Sistema')).toBeInTheDocument()
    expect(timeline.getByText('Motivo: Disco equivocado')).toBeInTheDocument()
  })

  it('un reproceso se lee con el número de orden y de disco, sin códigos internos', async () => {
    const reprocess = entry('r', {
      action: 'REPROCESS_CREATED',
      entity: 'Reprocess',
      before: null,
      after: { orderId: 'o1', procedureId: 'p1', originalVerificationId: 'v1', discId: 'd1', pieces: 1 },
    })
    const routes: Record<string, unknown> = {
      '/api/audit': { items: [reprocess], total: 1 },
      '/api/orders/o1': { id: 'o1', number: '00026', procedures: [{ id: 'p1', workType: 'Corona' }] },
      '/api/discs': [{ id: 'd1', number: '#161', historicalCode: null, status: 'IN_USE' }],
      '/api/users': [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => json(200, routes[new URL(req.url).pathname])),
    )
    renderWithQueries(<HistoryFromApi />)
    expect(await screen.findByText('#161')).toBeInTheDocument()
    expect(await screen.findByText('00026')).toBeInTheDocument()
    expect(screen.getByText('Corona')).toBeInTheDocument()
    expect(screen.queryByText(/discId|orderId|v1/)).toBeNull()
  })

  it('filtra por acción en el servidor y vuelve a la primera página', async () => {
    const lastQuery = server(() => ({ items: [entry('a')], total: 1 }))
    renderWithQueries(<HistoryFromApi />)
    await screen.findByText('Camila')
    fireEvent.change(screen.getByLabelText('Acción'), { target: { value: 'DISC_RETURNED' } })
    await vi.waitFor(() => expect(lastQuery().get('action')).toBe('DISC_RETURNED'))
    expect(lastQuery().get('offset')).toBe('0')
  })

  it('pagina contra el servidor con el total que devuelve', async () => {
    const lastQuery = server((q) => ({ items: [entry('p' + q.get('offset'))], total: 45 }))
    renderWithQueries(<HistoryFromApi />)
    await screen.findByText('Camila')
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }))
    await vi.waitFor(() => expect(lastQuery().get('offset')).toBe('20'))
    expect(lastQuery().get('limit')).toBe('20')
  })

  it('avisa de un periodo invertido sin consultar al servidor', async () => {
    const lastQuery = server(() => ({ items: [entry('a')], total: 1 }))
    renderWithQueries(<HistoryFromApi />)
    await screen.findByText('Camila')
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-10' } })
    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final.')).toBeInTheDocument()
    expect(lastQuery().get('from')).not.toBe('2026-12-10')
  })

  it('sin entradas, lo dice', async () => {
    server(() => ({ items: [], total: 0 }))
    renderWithQueries(<HistoryFromApi />)
    expect(await screen.findByText('Sin eventos')).toBeInTheDocument()
  })
})
