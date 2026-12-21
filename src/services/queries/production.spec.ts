import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchBoard, fetchProductionHistory, moveProcedure, productionKeys } from './production'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

afterEach(() => vi.unstubAllGlobals())

describe('tablero de producción', () => {
  it('pide el tablero', async () => {
    const fetchMock = vi.fn(async () => json(200, { RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchBoard()
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/production/board')
    expect(productionKeys.board()).toEqual(['production', 'board'])
  })

  it('mueve un procedimiento con PUT, con el motivo solo si lo hay', async () => {
    const fetchMock = vi.fn(async () => json(200, { procedureId: 'p1', state: 'READY' }))
    vi.stubGlobal('fetch', fetchMock)
    await moveProcedure({ orderId: 'o1', procedureId: 'p1', state: 'READY' })
    const req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname, await req.json()]).toEqual(['PUT', '/api/production/orders/o1/procedures/p1/state', { state: 'READY' }])
    await moveProcedure({ orderId: 'o1', procedureId: 'p1', state: 'RECEIVED', reason: 'Se entregó por error' })
    expect(await last(fetchMock).json()).toEqual({ state: 'RECEIVED', reason: 'Se entregó por error' })
  })
})

describe('historial diario', () => {
  it('pide el día y la persona elegida', async () => {
    const fetchMock = vi.fn(async () => json(200, { date: '2026-12-19', userId: null, changes: [], byState: {}, reopened: 0 }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchProductionHistory({ date: '2026-12-19', userId: 'u2' })
    const url = new URL(last(fetchMock).url)
    expect(url.pathname).toBe('/api/production/history')
    expect(Object.fromEntries(url.searchParams)).toEqual({ date: '2026-12-19', userId: 'u2' })
    expect(productionKeys.history({ date: '2026-12-19' })).toEqual(['production', 'history', { date: '2026-12-19' }])
  })
})
