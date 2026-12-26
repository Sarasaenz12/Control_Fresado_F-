import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors'
import { createIntake, fetchIntakes, fetchMovements, fetchReferences, fetchStock, fetchSuppliers, inventoryKeys, type StockRow } from './inventory'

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
  usesGeneralMin: false,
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

describe('ingresos', () => {
  const intake = { id: 'i1', supplier: 'Dental Sur', invoiceNumber: 'F-1', date: '2026-12-18', total: 3 }
  const lastRequest = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

  it('lista los ingresos', async () => {
    const fetchMock = vi.fn(async () => json(200, [intake]))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchIntakes()).resolves.toEqual([intake])
    expect(new URL(lastRequest(fetchMock).url).pathname).toBe('/api/inventory/intakes')
  })

  it('lista las referencias activas y los proveedores', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchReferences()
    expect(new URL(lastRequest(fetchMock).url).pathname).toBe('/api/inventory/references')
    await fetchSuppliers()
    expect(new URL(lastRequest(fetchMock).url).pathname).toBe('/api/inventory/catalogs/suppliers')
  })

  it('registra un ingreso con POST y devuelve el creado', async () => {
    const created = { ...intake, items: [], attachment: null }
    const fetchMock = vi.fn(async () => json(201, created))
    vi.stubGlobal('fetch', fetchMock)
    const body = { supplier: 'Dental Sur', invoiceNumber: 'F-1', date: '2026-12-18', items: [{ referenceId: 'r1', quantity: 3 }] }
    await expect(createIntake(body)).resolves.toEqual(created)
    const req = lastRequest(fetchMock)
    expect(req.method).toBe('POST')
    expect(await req.json()).toEqual(body)
  })

  it('una factura repetida llega como ApiError con el mensaje del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(409, { status: 409, code: 'INTAKE_DUPLICATE', message: 'Esa factura ya está registrada para ese proveedor.' })),
    )
    await expect(createIntake({ supplier: 'a', invoiceNumber: 'b', date: '2026-12-18', items: [] })).rejects.toBeInstanceOf(ApiError)
  })

  it('las claves de ingresos, referencias y proveedores cuelgan de inventario', () => {
    for (const k of [inventoryKeys.intakes(), inventoryKeys.references(), inventoryKeys.suppliers()]) expect(k[0]).toBe('inventory')
  })
})

describe('movimientos', () => {
  it('pide los movimientos del periodo al reporte de inventario', async () => {
    const body = { total: 0, byType: { INTAKE: 0, DELIVERY: 0, RETURN: 0 }, items: [] }
    const fetchMock = vi.fn(async () => json(200, body))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchMovements({ from: '2026-11-19', to: '2026-12-19' })).resolves.toEqual(body)
    const url = new URL((fetchMock.mock.calls[0] as unknown as [Request])[0].url)
    expect(url.pathname).toBe('/api/reports/inventory/movements')
    expect([url.searchParams.get('from'), url.searchParams.get('to')]).toEqual(['2026-11-19', '2026-12-19'])
    expect(inventoryKeys.movements({ from: 'a', to: 'b' })[0]).toBe('inventory')
  })
})
