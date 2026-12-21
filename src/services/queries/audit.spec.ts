import { afterEach, describe, expect, it, vi } from 'vitest'
import { auditKeys, fetchAudit } from './audit'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

afterEach(() => vi.unstubAllGlobals())

describe('bitácora', () => {
  it('pide una página de la bitácora con sus filtros', async () => {
    const page = { items: [], total: 0 }
    const fetchMock = vi.fn(async () => json(200, page))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchAudit({ limit: 20, offset: 40, action: 'DISC_DELIVERED', from: '2026-12-01' })).resolves.toEqual(page)
    const url = new URL(last(fetchMock).url)
    expect(url.pathname).toBe('/api/audit')
    expect(Object.fromEntries(url.searchParams)).toEqual({ limit: '20', offset: '40', action: 'DISC_DELIVERED', from: '2026-12-01' })
  })

  it('cada combinación de filtros y página tiene su clave en caché', () => {
    expect(auditKeys.list({ limit: 20, offset: 0 })).toEqual(['audit', { limit: 20, offset: 0 }])
  })
})
