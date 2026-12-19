import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignDocument, documentKeys, downloadDocument, fetchPendingDocuments, uploadDocument } from './orderDocuments'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]

afterEach(() => vi.unstubAllGlobals())

describe('documentos de órdenes', () => {
  it('pide la bandeja de pendientes', async () => {
    const fetchMock = vi.fn(async () => json(200, []))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchPendingDocuments()).resolves.toEqual([])
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/order-documents/pending')
    expect(documentKeys.pending()).toEqual(['orders', 'documents', 'pending'])
  })

  it('asocia un PDF a una orden por su número', async () => {
    const fetchMock = vi.fn(async () => json(200, { id: 'd1' }))
    vi.stubGlobal('fetch', fetchMock)
    await assignDocument('d1', '26')
    const req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['PUT', '/api/order-documents/d1/order'])
    expect(await req.json()).toEqual({ number: '26' })
  })

  it('sube el PDF como formulario con su clase', async () => {
    const fetchMock = vi.fn(async () => json(201, { id: 'd1' }))
    vi.stubGlobal('fetch', fetchMock)
    await uploadDocument(new File(['%PDF'], 'orden 00026.pdf', { type: 'application/pdf' }), 'WORK_ORDER')
    const req = last(fetchMock)
    expect([req.method, new URL(req.url).pathname]).toEqual(['POST', '/api/order-documents'])
    expect(req.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=/)
    const form = await req.formData()
    expect(form.get('kind')).toBe('WORK_ORDER')
    expect((form.get('file') as File).name).toBe('orden 00026.pdf')
  })

  it('descarga el PDF como archivo', async () => {
    const fetchMock = vi.fn(async () => new Response('%PDF-1.7', { status: 200, headers: { 'content-type': 'application/pdf' } }))
    vi.stubGlobal('fetch', fetchMock)
    const blob = await downloadDocument('d1')
    expect(new URL(last(fetchMock).url).pathname).toBe('/api/order-documents/d1/file')
    expect(await blob.text()).toBe('%PDF-1.7')
  })
})
