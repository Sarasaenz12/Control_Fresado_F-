import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors'
import { fetchStock, inventoryKeys, type StockRow } from './inventory'

const row: StockRow = {
  referenceId: 'r1',
  name: '98×18 A2',
  material: 'Zirconio',
  brand: 'Marca X',
  discType: 'Multicapa',
  available: 3,
  inUse: 1,
  retired: 0,
  minStock: null,
  lowStock: false,
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('fetchStock', () => {
  it('pide las existencias al servidor y devuelve las filas', async () => {
    const fetchMock = vi.fn(async () => json(200, [row]))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchStock()).resolves.toEqual([row])
    const req = fetchMock.mock.calls[0] as unknown as [Request]
    expect(new URL(req[0].url).pathname).toBe('/api/inventory/stock')
  })

  it('manda el filtro de reposición como onlyLow', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchStock({ onlyLow: true })
    const req = (fetchMock.mock.calls[0] as unknown as [Request])[0]
    expect(new URL(req.url).searchParams.get('onlyLow')).toBe('true')
  })

  it('un 403 (no es ADMIN) llega como ApiError en español', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })),
    )
    const error = await fetchStock().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, message: 'No tienes permiso para hacer esto.' })
  })
})

describe('inventoryKeys', () => {
  it('todo cuelga de la raíz para invalidar el módulo junto', () => {
    expect(inventoryKeys.stock({ onlyLow: true }).slice(0, 1)).toEqual(inventoryKeys.all)
    expect(inventoryKeys.stock()).not.toEqual(inventoryKeys.stock({ onlyLow: true }))
  })
})
