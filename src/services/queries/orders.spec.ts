import { afterEach, describe, expect, it, vi } from 'vitest'
import { changeOrderArea, createOrder, fetchOrder, fetchOrders, orderKeys, setProcedureAuthorization, syncOrders } from './orders'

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

describe('sincronizar la hoja', () => {
  it('pide al servidor leer la hoja de órdenes', async () => {
    const fetchMock = vi.fn(async (_req: Request) => json(200, { created: 1, updated: 0, unchanged: 0, beforeCutoff: 0, skipped: [] }))
    vi.stubGlobal('fetch', fetchMock)
    expect((await syncOrders()).created).toBe(1)
    const req = fetchMock.mock.calls[0][0]
    expect(req.method).toBe('POST')
    expect(new URL(req.url).pathname).toBe('/api/orders/sync')
  })
})

describe('crear una orden a mano', () => {
  it('envía la orden con POST y devuelve la creada', async () => {
    const fetchMock = vi.fn(
      async (_req: Request) => new Response(JSON.stringify({ id: 'o1' }), { status: 201, headers: { 'content-type': 'application/json' } }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const body = { number: '26', client: 'Clínica Demo', area: 'CLINIC' as const, priority: 'NORMAL' as const, procedures: [{ workType: 'Corona', pieces: 2 }] }
    await expect(createOrder(body)).resolves.toEqual({ id: 'o1' })
    const req = fetchMock.mock.calls[0][0]
    expect([req.method, new URL(req.url).pathname, await req.json()]).toEqual(['POST', '/api/orders', body])
  })
})
