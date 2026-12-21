import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalogKeys, createCatalogItem, createReference, fetchAllReferences, fetchCatalog, updateCatalogItem, updateReference } from './catalogs'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]
const stub = () => {
  const fetchMock = vi.fn(async () => json(200, []))
  vi.stubGlobal('fetch', fetchMock)
  return () => last(fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

describe('catálogos', () => {
  it('lista un catálogo con las opciones desactivadas incluidas', async () => {
    const req = stub()
    await fetchCatalog('disc-types')
    const url = new URL(req().url)
    expect(url.pathname).toBe('/api/inventory/catalogs/disc-types')
    expect(url.searchParams.get('includeInactive')).toBe('true')
  })

  it('crea con POST y renombra o activa con PATCH', async () => {
    const req = stub()
    await createCatalogItem({ kind: 'brands', name: 'Ivoclar' })
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['POST', '/api/inventory/catalogs/brands', { name: 'Ivoclar' }])
    await updateCatalogItem({ kind: 'brands', id: 'b1', active: false })
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['PATCH', '/api/inventory/catalogs/brands/b1', { active: false }])
  })

  it('las claves cuelgan de inventario, para refrescar existencias e ingresos al cambiar un nombre', () => {
    expect(catalogKeys.list('colors')).toEqual(['inventory', 'catalogs', 'colors'])
  })
})

describe('referencias', () => {
  it('lista todas, también las desactivadas', async () => {
    const req = stub()
    await fetchAllReferences()
    const url = new URL(req().url)
    expect(url.pathname).toBe('/api/inventory/references')
    expect(url.searchParams.get('includeInactive')).toBe('true')
  })

  it('crea con POST y edita con PATCH', async () => {
    const req = stub()
    const body = { materialId: 'm', brandId: 'b', discTypeId: 't', colorId: 'c', diameter: 98, height: 18, minStock: null, code: null }
    await createReference(body)
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['POST', '/api/inventory/references', body])
    await updateReference({ id: 'r1', minStock: 2 })
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['PATCH', '/api/inventory/references/r1', { minStock: 2 }])
  })
})
