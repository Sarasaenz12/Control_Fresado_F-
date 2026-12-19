import { afterEach, describe, expect, it, vi } from 'vitest'
import { chartKeys, deleteChart, fetchCharts, saveChart } from './charts'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const draft = { name: 'Por área', metric: 'VALID_PIECES', dimension: 'AREA', chartType: 'PIE' } as const

afterEach(() => vi.unstubAllGlobals())

describe('gráficas guardadas', () => {
  it('lista, crea (POST), edita (PATCH con id) y borra', async () => {
    const fetchMock = vi.fn(async (req: Request) => (req.method === 'DELETE' ? new Response(null, { status: 204 }) : json(200, [])))
    vi.stubGlobal('fetch', fetchMock)
    await fetchCharts()
    await saveChart({ ...draft })
    await saveChart({ ...draft, id: 'c1' })
    await deleteChart('c1')
    const calls = fetchMock.mock.calls.map(([r]) => `${r.method} ${new URL(r.url).pathname}`)
    expect(calls).toEqual(['GET /api/charts', 'POST /api/charts', 'PATCH /api/charts/c1', 'DELETE /api/charts/c1'])
    expect(await fetchMock.mock.calls[2][0].json()).toEqual(draft)
    expect(chartKeys.all).toEqual(['charts'])
  })
})
