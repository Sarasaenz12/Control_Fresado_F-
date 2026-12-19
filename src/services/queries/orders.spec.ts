import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchOrders, orderKeys } from './orders'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('órdenes', () => {
  it('pide la lista con sus filtros y paginación', async () => {
    const fetchMock = vi.fn(async () => json(200, { items: [], total: 0 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchOrders({ client: 'Ruiz', area: 'LAB', limit: 50, offset: 50 })).resolves.toEqual({ items: [], total: 0 })
    const url = new URL((fetchMock.mock.calls[0] as unknown as [Request])[0].url)
    expect(url.pathname).toBe('/api/orders')
    expect(Object.fromEntries(url.searchParams)).toEqual({ client: 'Ruiz', area: 'LAB', limit: '50', offset: '50' })
  })

  it('las claves cuelgan de órdenes', () => {
    expect(orderKeys.list({ limit: 50, offset: 0 })[0]).toBe('orders')
  })
})
