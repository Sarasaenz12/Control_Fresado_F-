import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchVerifications, fetchVerificationStatus, revertVerification, verificationKeys, verifyProcedure } from './verification'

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

  it('confirma piezas con un disco y revierte con motivo', async () => {
    const fetchMock = vi.fn(async () => json(201, { id: 'v1' }))
    vi.stubGlobal('fetch', fetchMock)
    await verifyProcedure('o1', 'p1', { discId: 'd1', pieces: 2 })
    let req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/procedures/p1/verifications'])
    expect(await req.json()).toEqual({ discId: 'd1', pieces: 2 })
    await revertVerification('o1', 'v1', 'Disco equivocado')
    req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/orders/o1/verifications/v1/revert'])
    expect(await req.json()).toEqual({ reason: 'Disco equivocado' })
  })
})
