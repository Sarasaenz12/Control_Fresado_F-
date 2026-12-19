import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignDiscNumber, deliverDisc, discKeys, fetchDisc, fetchDiscHistory, fetchDiscs, fetchNextNumber, fetchUsers, returnDisc } from './discs'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

afterEach(() => vi.unstubAllGlobals())

describe('discos', () => {
  it('lista los discos disponibles de una referencia', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchDiscs({ status: 'AVAILABLE', referenceId: 'r1' })
    const url = new URL(last(fetchMock).url)
    expect(url.pathname).toBe('/api/discs')
    expect(url.searchParams.get('status')).toBe('AVAILABLE')
    expect(url.searchParams.get('referenceId')).toBe('r1')
  })

  it('pide el siguiente número de una serie', async () => {
    const fetchMock = vi.fn(async () => json(200, { series: 'PM', sequence: 10, number: 'PM10' }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchNextNumber('PM')).resolves.toEqual({ series: 'PM', sequence: 10, number: 'PM10' })
    const url = new URL(last(fetchMock).url)
    expect(url.pathname).toBe('/api/discs/next-number')
    expect(url.searchParams.get('series')).toBe('PM')
  })

  it('asigna el número con PUT y entrega con POST', async () => {
    const fetchMock = vi.fn(async () => json(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await assignDiscNumber('d1', { series: 'NUMERIC', sequence: 228 })
    let req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['PUT', '/api/discs/d1/number'])
    expect(await req.json()).toEqual({ series: 'NUMERIC', sequence: 228 })
    await deliverDisc('d1', 'u1')
    req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/discs/d1/delivery'])
    expect(await req.json()).toEqual({ recipientId: 'u1' })
  })

  it('lista los usuarios', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchUsers()
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/users')
  })

  it('las claves de discos cuelgan de inventario, para refrescarse con las existencias', () => {
    expect(discKeys.list({ status: 'AVAILABLE' })[0]).toBe('inventory')
  })
})

describe('devolución', () => {
  it('registra la devolución con POST y la fecha final y el resultado', async () => {
    const fetchMock = vi.fn(async () => json(201, { discId: 'd1', number: '#228', status: 'RETIRED', outcome: 'EXHAUSTED', endDate: '2026-12-19' }))
    vi.stubGlobal('fetch', fetchMock)
    await returnDisc('d1', { endDate: '2026-12-19', outcome: 'EXHAUSTED' })
    const req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/discs/d1/return'])
    expect(await req.json()).toEqual({ endDate: '2026-12-19', outcome: 'EXHAUSTED' })
  })
})

describe('ficha del disco', () => {
  it('pide el disco y su historial por id', async () => {
    const fetchMock = vi.fn(async () => json(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await fetchDisc('d1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/discs/d1')
    await fetchDiscHistory('d1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/discs/d1/history')
    expect(discKeys.detail('d1')).toEqual(['inventory', 'discs', 'detail', 'd1'])
  })
})
