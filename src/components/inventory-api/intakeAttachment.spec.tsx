import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { installFakeXhr, type FakeReply } from '../../test/fakeXhr'
import { IntakesFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const summary = { id: 'i1', supplier: 'Dental Sur', invoiceNumber: 'F-120', date: '2026-12-18', total: 3 }
const pdf = (name = 'F-120.pdf', size = 2048) => new File([new Uint8Array(size)], name, { type: 'application/pdf' })

let attachment: { name: string; mimeType: string; size: number } | null
let calls: Request[]
const clicked: string[] = []

/** Servidor simulado: el ingreso guarda su documento; la subida va por el XMLHttpRequest simulado. */
function server(replies: FakeReply[] = [{ status: 200, progress: [0.4, 1] }]) {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      calls.push(req)
      const path = new URL(req.url).pathname
      if (path === '/api/inventory/intakes') return json(200, [summary])
      if (path === '/api/inventory/intakes/i1') return json(200, { ...summary, items: [{ referenceId: 'r1', name: '98×18 A2', quantity: 3 }], attachment })
      if (path === '/api/inventory/intakes/i1/attachment' && req.method === 'GET') return new Response(new Blob(['%PDF']), { status: 200 })
      if (path === '/api/inventory/intakes/i1/attachment' && req.method === 'DELETE') {
        attachment = null
        return new Response(null, { status: 204 })
      }
      return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    }),
  )
  let n = 0
  return installFakeXhr(() => {
    const r = replies[Math.min(n++, replies.length - 1)]
    if ((r.status ?? 200) === 200 && !r.networkError) attachment = { name: 'F-120.pdf', mimeType: 'application/pdf', size: 2048 }
    return { body: attachment ?? undefined, ...r }
  })
}

beforeEach(() => {
  attachment = null
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push(this.download)
  })
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  toast.mockReset()
})

async function openIntake() {
  const r = renderWithQueries(<IntakesFromApi f={{}} />)
  await r.user.click((await screen.findAllByText('F-120'))[0])
  const dialog = await screen.findByRole('dialog')
  await within(dialog).findByText('98×18 A2')
  return { ...r, doc: within(dialog).getByRole('region', { name: 'Documento de la factura' }) }
}

describe('documento de la factura de un ingreso', () => {
  it('al abrir el ingreso se ven sus líneas; sin documento se puede adjuntar y se ve el avance', async () => {
    const sent = server([{ status: 200, progress: [0.4], delayMs: 30 }])
    const { user, doc } = await openIntake()
    expect(within(doc).getByText(/Sin documento/)).toBeInTheDocument()

    await user.upload(within(doc).getByLabelText('Archivo de la factura'), pdf())
    expect(await within(doc).findByRole('progressbar', { name: 'Subiendo documento' })).toHaveAttribute('aria-valuenow', '40')
    expect(await within(doc).findByText('F-120.pdf · 2 KB')).toBeInTheDocument()
    expect(within(doc).queryByRole('progressbar')).not.toBeInTheDocument()
    expect(sent[0]).toMatchObject({ method: 'PUT', url: expect.stringContaining('/api/inventory/intakes/i1/attachment') })
    expect((sent[0].body as FormData).get('file')).toBeInstanceOf(File)
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Documento adjuntado' }))
  })

  it('rechaza otro tipo o un archivo muy pesado sin enviarlo', async () => {
    const sent = server()
    const { doc } = await openIntake()
    const input = within(doc).getByLabelText('Archivo de la factura')
    fireEvent.change(input, { target: { files: [new File(['x'], 'f.xlsx', { type: 'application/vnd.ms-excel' })] } })
    expect(within(doc).getByRole('alert')).toHaveTextContent('Solo se aceptan PDF, PNG o JPG.')
    fireEvent.change(input, { target: { files: [pdf('grande.pdf', 6 * 1024 * 1024)] } })
    expect(within(doc).getByRole('alert')).toHaveTextContent('El archivo pesa 6 MB; el máximo es 5 MB.')
    expect(within(doc).queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it('si la subida falla lo dice y al reintentar sube el mismo archivo', async () => {
    const sent = server([{ networkError: true }, { status: 200 }])
    const { user, doc } = await openIntake()
    await user.upload(within(doc).getByLabelText('Archivo de la factura'), pdf())
    expect(await within(doc).findByRole('alert')).toHaveTextContent('No hay conexión con el servidor')
    await user.click(within(doc).getByRole('button', { name: 'Reintentar' }))
    expect(await within(doc).findByText('F-120.pdf · 2 KB')).toBeInTheDocument()
    expect(sent).toHaveLength(2)
    expect((sent[1].body as FormData).get('file')).toEqual((sent[0].body as FormData).get('file'))
  })

  it('con documento se descarga con su nombre y se puede quitar tras confirmar', async () => {
    server()
    attachment = { name: 'F-120.pdf', mimeType: 'application/pdf', size: 2048 }
    const { user, doc } = await openIntake()
    await within(doc).findByText('F-120.pdf · 2 KB')

    await user.click(within(doc).getByRole('button', { name: 'Descargar' }))
    await vi.waitFor(() => expect(clicked.at(-1)).toBe('F-120.pdf'))

    await user.click(within(doc).getByRole('button', { name: 'Quitar' }))
    await user.click(within(doc).getByRole('button', { name: 'Sí, quitar' }))
    expect(await within(doc).findByText(/Sin documento/)).toBeInTheDocument()
    expect(calls.some((r) => r.method === 'DELETE')).toBe(true)
  })
})
