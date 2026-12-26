import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchAllReprocesses,
  fetchDiscMilling,
  fetchDiscrepancies,
  fetchVerificationOverview,
  fetchReprocesses,
  fetchVerifications,
  fetchVerificationStatus,
  registerReprocess,
  revertReprocess,
  revertVerification,
  verificationKeys,
  verifyMilling,
} from './verification'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

afterEach(() => vi.unstubAllGlobals())

describe('verificación', () => {
  it('lee el estado y las verificaciones de la orden', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchVerificationStatus('o1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/orders/o1/verification-status')
    await fetchVerifications('o1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/orders/o1/verifications')
    expect(verificationKeys.status('o1')).toEqual(['orders', 'verification', 'o1', 'status'])
  })

  it('confirma los discos de un trabajo de una vez y revierte con motivo', async () => {
    const fetchMock = vi.fn(async () => json(201, { id: 'v1' }))
    vi.stubGlobal('fetch', fetchMock)
    const body = { entries: [{ discId: 'd1', pieces: 2 }], milledOn: null, notes: '' }
    await verifyMilling('o1', 'p1', body)
    let req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/procedures/p1/milling'])
    expect(await req.json()).toEqual(body)
    await revertVerification('o1', 'v1', 'Disco equivocado')
    req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/verifications/v1/revert'])
    expect(await req.json()).toEqual({ reason: 'Disco equivocado' })
  })
})

describe('reprocesos', () => {
  it('lista, registra y revierte', async () => {
    const fetchMock = vi.fn(async () => json(201, { id: 'r1' }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchReprocesses('o1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/orders/o1/reprocesses')
    const body = { originalVerificationId: 'v1', reason: 'Se fracturó', entries: [{ discId: 'd1', pieces: 1 }] }
    await registerReprocess('o1', 'p1', body)
    let req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/procedures/p1/reprocess-milling'])
    expect(await req.json()).toEqual(body)
    await revertReprocess('o1', 'r1', 'Registro duplicado')
    req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/reprocesses/r1/revert'])
    expect(verificationKeys.reprocesses('o1')).toEqual(['orders', 'verification', 'o1', 'reprocesses'])
  })
})

describe('bandejas de todas las órdenes', () => {
  it('pide las discrepancias y todos los reprocesos', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await fetchDiscrepancies()
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/discrepancies')
    await fetchAllReprocesses()
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/reprocesses')
    expect(verificationKeys.discrepancies()).toEqual(['orders', 'verification', 'discrepancies'])
    expect(verificationKeys.allReprocesses()).toEqual(['orders', 'verification', 'reprocesses'])
  })
})

describe('fresados de un disco', () => {
  it('pide los fresados y reprocesos hechos con el disco', async () => {
    const fetchMock = vi.fn(async () => json(200, { verifications: [], reprocesses: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchDiscMilling('d1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/discs/d1/milling')
    expect(verificationKeys.disc('d1')).toEqual(['orders', 'verification', 'disc', 'd1'])
  })
})

describe('resumen de verificación', () => {
  it('pide el resumen de todas las órdenes', async () => {
    const fetchMock = vi.fn(async () => json(200, { counts: {}, toVerify: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchVerificationOverview()
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/verification/overview')
    expect(verificationKeys.overview()).toEqual(['orders', 'verification', 'overview'])
  })
})
