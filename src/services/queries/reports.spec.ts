import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadReport, fetchConsolidated, fetchReport, reportKeys } from './reports'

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

describe('reportes por id', () => {
  it('pide el reporte con su periodo solo si lo usa, y su Excel en /export', async () => {
    const fetchMock = vi.fn(async (_req: Request) => json(200, { total: 0, items: [] }))
    vi.stubGlobal('fetch', fetchMock)
    const range = { from: '2026-01-01', to: '2026-12-19' }
    await fetchReport('tiempos', range)
    let url = new URL(fetchMock.mock.calls[0][0].url)
    expect(url.pathname).toBe('/api/reports/inventory/usage-times')
    expect(url.searchParams.get('from')).toBe('2026-01-01')
    await fetchReport('existencias', range)
    url = new URL(fetchMock.mock.calls[1][0].url)
    expect(url.pathname).toBe('/api/reports/inventory/stock')
    expect(url.search).toBe('')

    fetchMock.mockResolvedValueOnce(new Response(new Blob(['xlsx']), { status: 200 }))
    expect(await downloadReport('compras', range)).toBeInstanceOf(Blob)
    url = new URL(fetchMock.mock.calls[2][0].url)
    expect(url.pathname).toBe('/api/reports/inventory/purchases/export')
    expect(reportKeys.report('tiempos', range)).toEqual(['reports', 'tiempos', range])
  })
})
