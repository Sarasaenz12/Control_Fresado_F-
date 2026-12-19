import { afterEach, describe, expect, it, vi } from 'vitest'
import { changeOrderArea, fetchOrder, fetchOrders, orderKeys, setProcedureAuthorization } from './orders'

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

describe('una orden', () => {
  const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

  it('pide la orden por su id', async () => {
    const fetchMock = vi.fn(async () => json(200, { id: 'o1' }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchOrder('o1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/orders/o1')
    expect(orderKeys.detail('o1')).toEqual(['orders', 'detail', 'o1'])
  })

  it('cambia la autorización de un procedimiento y el área con PUT', async () => {
    const fetchMock = vi.fn(async () => json(200, { id: 'o1' }))
    vi.stubGlobal('fetch', fetchMock)
    await setProcedureAuthorization('o1', 'p1', 'REJECTED')
    let req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['PUT', '/api/orders/o1/procedures/p1/authorization'])
    expect(await req.json()).toEqual({ authorization: 'REJECTED' })
    await changeOrderArea('o1', 'CLINIC')
    req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['PUT', '/api/orders/o1/area'])
    expect(await req.json()).toEqual({ area: 'CLINIC' })
  })
})
