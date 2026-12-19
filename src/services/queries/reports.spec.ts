import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchConsolidated, reportKeys } from './reports'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('consolidado', () => {
  it('pide las piezas válidas entre dos días', async () => {
    const fetchMock = vi.fn(async (_req: Request) => json(200, { total: 3 }))
    vi.stubGlobal('fetch', fetchMock)
    expect((await fetchConsolidated({ from: '2026-12-01', to: '2026-12-19' })).total).toBe(3)
    const url = new URL(fetchMock.mock.calls[0][0].url)
    expect(url.pathname).toBe('/api/reports/consolidated')
    expect(url.searchParams.get('from')).toBe('2026-12-01')
    expect(url.searchParams.get('to')).toBe('2026-12-19')
    expect(reportKeys.consolidated({ from: 'a', to: 'b' })).toEqual(['reports', 'consolidated', { from: 'a', to: 'b' }])
  })
})
