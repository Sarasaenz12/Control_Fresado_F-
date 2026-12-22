import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { OrdersApiTabs, ReviewDocFromApi, ReviewFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const doc = (id: string, extra: object = {}) => ({
  id,
  kind: 'WORK_ORDER',
  name: `${id}.pdf`,
  size: 150 * 1024,
  status: 'PENDING_REVIEW',
  orderId: null,
  detectedNumber: null,
  reading: null,
  reviewReason: 'NUMBER_NOT_FOUND',
  uploadedAt: '2026-12-19T15:00:00.000Z',
  ...extra,
})

interface Options {
  pending?: object[]
  upload?: Response
  assign?: Response
  download?: Response
}

/** Servidor simulado de documentos; guarda cada petición. */
function server(o: Options = {}) {
  let pending = o.pending ?? []
  const calls: { method: string; url: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const body = req.method === 'PUT' ? await req.json() : undefined
      calls.push({ method: req.method, url: req.url, body })
      const path = new URL(req.url).pathname
      if (req.method === 'POST') return o.upload ?? json(201, doc('nuevo', { name: 'orden 00026.pdf', status: 'LINKED', reviewReason: null }))
      if (req.method === 'PUT') {
        if (o.assign) return o.assign
        const id = path.split('/')[3]
        pending = pending.filter((d) => (d as { id: string }).id !== id)
        return json(200, doc(id, { status: 'LINKED' }))
      }
      if (path.endsWith('/file')) return o.download ?? new Response('%PDF', { status: 200, headers: { 'content-type': 'application/pdf' } })
      return json(200, pending)
    }),
  )
  return calls
}

const pdf = (name = 'orden 00026.pdf') => new File(['%PDF'], name, { type: 'application/pdf' })

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.unstubAllGlobals())

describe('ReviewFromApi', () => {
  it('sin pendientes, la bandeja está vacía', async () => {
    server()
    renderWithQueries(<ReviewFromApi />)
    expect(screen.getByText('Cargando la bandeja…')).toBeInTheDocument()
    expect(await screen.findByText('Bandeja vacía')).toBeInTheDocument()
  })

  it('cada pendiente con su motivo, clase, tamaño y lo leído', async () => {
    server({
      pending: [
        doc('d1', {
          kind: 'PRICE_TICKET',
          reviewReason: 'ORDER_NOT_FOUND',
          detectedNumber: '00031',
          reading: { documentType: 'PRICE_TICKET', number: '00031', items: [{ name: 'Carilla', detail: null, quantity: 1, toQuote: true }] },
        }),
      ],
    })
    renderWithQueries(<ReviewFromApi />)
    expect(await screen.findByText('La orden aún no existe')).toBeInTheDocument()
    expect(screen.getByText(/Ticket de precios · 150 KB/)).toBeInTheDocument()
    expect(screen.getByText('1 × Carilla · a cotizar')).toBeInTheDocument()
    expect(screen.getByLabelText('N.º de orden para d1.pdf')).toHaveValue('00031')
  })

  it('asocia un pendiente a una orden y sale de la bandeja; valida el número antes', async () => {
    const calls = server({ pending: [doc('d1')] })
    const { user } = renderWithQueries(<ReviewFromApi />)
    const input = await screen.findByLabelText('N.º de orden para d1.pdf')
    await user.click(screen.getByRole('button', { name: 'Asociar' }))
    expect(screen.getByText('Escribe el número de la orden.')).toBeInTheDocument()
    await user.type(input, '26')
    await user.click(screen.getByRole('button', { name: 'Asociar' }))
    expect(await screen.findByText('Bandeja vacía')).toBeInTheDocument()
    const put = calls.find((r) => r.method === 'PUT')!
    expect(new URL(put.url).pathname).toBe('/api/order-documents/d1/order')
    expect(put.body).toEqual({ number: '26' })
  })

  it('si la orden no existe, lo dice en la tarjeta', async () => {
    server({ pending: [doc('d1')], assign: json(404, { status: 404, code: 'ORDER_NOT_FOUND', message: 'La orden no existe.' }) })
    const { user } = renderWithQueries(<ReviewFromApi />)
    await user.type(await screen.findByLabelText('N.º de orden para d1.pdf'), '99')
    await user.click(screen.getByRole('button', { name: 'Asociar' }))
    expect(await screen.findByText('La orden no existe.')).toBeInTheDocument()
  })

  it('descarga el PDF; si falla, lo dice', async () => {
    server({ pending: [doc('d1')] })
    const { user } = renderWithQueries(<ReviewFromApi />)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await user.click(await screen.findByRole('button', { name: 'Descargar' }))
    await vi.waitFor(() => expect(click).toHaveBeenCalled())
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
    click.mockRestore()
  })

  it('una descarga fallida muestra el error', async () => {
    server({ pending: [doc('d1')], download: json(404, { status: 404, code: 'DOCUMENT_FILE_MISSING', message: 'El archivo ya no está.' }) })
    const { user } = renderWithQueries(<ReviewFromApi />)
    await user.click(await screen.findByRole('button', { name: 'Descargar' }))
    expect(await screen.findByText('El archivo ya no está.')).toBeInTheDocument()
  })

  it('sube un PDF con su clase; dice si quedó asociado o en revisión; valida el archivo', async () => {
    server()
    const append = vi.spyOn(FormData.prototype, 'append')
    const { user } = renderWithQueries(<ReviewFromApi />)
    await screen.findByText('Bandeja vacía')
    await user.click(screen.getByRole('button', { name: 'Subir' }))
    expect(screen.getByText('Elige un PDF.')).toBeInTheDocument()
    const input = screen.getByLabelText(/Archivo/) as HTMLInputElement
    await user.upload(input, pdf())
    await user.selectOptions(screen.getByDisplayValue('Orden de trabajo'), 'PRICE_TICKET')
    await user.click(screen.getByRole('button', { name: 'Subir' }))
    expect(await screen.findByText('«orden 00026.pdf» quedó asociado a su orden.')).toBeInTheDocument()
    expect(append).toHaveBeenCalledWith('kind', 'PRICE_TICKET')
    append.mockRestore()
  })

  it('una subida que queda en revisión o falla lo dice', async () => {
    server({ upload: json(201, doc('nuevo', { name: 'scan.pdf', reviewReason: 'CONTENT_UNREADABLE' })) })
    const { user } = renderWithQueries(<ReviewFromApi />)
    await screen.findByText('Bandeja vacía')
    await user.upload(screen.getByLabelText(/Archivo/), pdf('scan.pdf'))
    await user.click(screen.getByRole('button', { name: 'Subir' }))
    expect(await screen.findByText('«scan.pdf» quedó en revisión: no se pudo leer el contenido.')).toBeInTheDocument()
  })

  it('un error al subir se muestra', async () => {
    server({ upload: json(422, { status: 422, code: 'DOCUMENT_EMPTY', message: 'El PDF está vacío.' }) })
    const { user } = renderWithQueries(<ReviewFromApi />)
    await screen.findByText('Bandeja vacía')
    await user.upload(screen.getByLabelText(/Archivo/), pdf())
    await user.click(screen.getByRole('button', { name: 'Subir' }))
    expect(await screen.findByText('El PDF está vacío.')).toBeInTheDocument()
  })
})

describe('OrdersApiTabs', () => {
  it('lleva a cada lista y dice cuántas hay pendientes y por revisar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, { PENDING: 4, REVIEW: 2 })),
    )
    const { user } = renderWithQueries(<OrdersApiTabs value="pendientes" />)
    expect(await screen.findByRole('button', { name: /Por revisar\s*2/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pendientes\s*4/ })).toBeInTheDocument()
    for (const [label, path] of [
      [/Por revisar/, '#/ordenes/por-revisar'],
      [/Historial/, '#/ordenes/historial'],
      [/Revisión documental/, '#/ordenes/revision'],
      [/Pendientes/, '#/ordenes'],
    ] as const) {
      await user.click(screen.getByRole('button', { name: label }))
      expect(location.hash).toBe(path)
    }
  })
})

describe('ReviewDocFromApi', () => {
  it('desde la bandeja, el nombre abre la ficha', async () => {
    server({ pending: [doc('d1')] })
    const { user } = renderWithQueries(<ReviewFromApi />)
    await user.click(await screen.findByRole('button', { name: 'd1.pdf' }))
    expect(location.hash).toContain('/ordenes/revision/d1')
  })

  it('muestra el PDF pendiente y, al asociarlo, vuelve a la bandeja', async () => {
    server({ pending: [doc('d1', { reviewReason: 'NUMBER_AMBIGUOUS' })] })
    const { user } = renderWithQueries(<ReviewDocFromApi id="d1" />)
    expect(screen.getByText('Cargando el documento…')).toBeInTheDocument()
    expect(await screen.findByText('El nombre trae varios números')).toBeInTheDocument()
    await user.type(screen.getByLabelText('N.º de orden para d1.pdf'), '26')
    await user.click(screen.getByRole('button', { name: 'Asociar' }))
    await vi.waitFor(() => expect(location.hash).toMatch(/#\/ordenes\/revision$/))
  })

  it('si ya no está en revisión, lo dice y ofrece volver', async () => {
    server()
    const { user } = renderWithQueries(<ReviewDocFromApi id="d9" />)
    expect(await screen.findByText('Este PDF ya no está en revisión')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Volver a la bandeja' }))
    expect(location.hash).toMatch(/#\/ordenes\/revision$/)
  })

  it('si la bandeja no carga, muestra el error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })),
    )
    renderWithQueries(<ReviewDocFromApi id="d1" />)
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })
})
