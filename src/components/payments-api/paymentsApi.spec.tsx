import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { OrderPayments, PaymentsFromApi } from '.'
import type { OrderApi } from '../../services/queries/orders'
import type { ClientReceiptApi, PaymentApi } from '../../domain/paymentsApi'

const toast = vi.hoisted(() => vi.fn())
const saveBlob = vi.hoisted(() => vi.fn())
vi.mock('../../services/download', () => ({ saveBlob }))
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const balance = { paid: 0, due: 300000, toHalf: 150000, toReturn: 0, totalIsFinal: true, reported: false }
const order = (over: Partial<OrderApi> = {}): OrderApi => ({
  id: 'o1',
  number: '00015',
  client: 'Dra. Demo',
  clientId: null,
  technicianId: null,
  area: 'LAB',
  priority: 'NORMAL',
  paymentStatus: 'PENDING',
  balance,
  receivedAt: '2026-12-15T14:00:00.000Z',
  dueDate: '2026-12-18',
  procedures: [],
  pricing: { subtotal: 300000, prime: 0, discount: null, total: 300000, toQuote: 0, unpriced: 0 },
  countablePieces: 1,
  pendingQuote: false,
  missingInfo: null,
  cancellation: null,
  ...over,
})
const payment = (over: Partial<PaymentApi> = {}): PaymentApi => ({
  id: 'a1',
  amount: 50000,
  paidOn: '2026-12-20',
  method: 'TRANSFER',
  reference: 'Nequi',
  createdBy: 'Leidy',
  createdAt: '2026-12-20T15:00:00.000Z',
  voided: null,
  receipt: null,
  ...over,
})

function serve(
  list: PaymentApi[],
  { receiptStatus = 200, writeStatus = 200, orders = [order()] as OrderApi[], total = 1, receipts = [] as ClientReceiptApi[], receiptsStatus = 200 } = {},
) {
  const sent: { method: string; path: string; body?: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const url = new URL(req.url)
      const path = url.pathname
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
      if (req.method === 'GET') {
        sent.push({ method: 'GET', path: path + url.search })
        if (path.endsWith('/receipt'))
          return receiptStatus === 200
            ? new Response('%PDF')
            : json({ status: 409, message: 'El archivo ya no está.', code: 'RECEIPT_NOT_FOUND' }, receiptStatus)
        if (path.endsWith('/counts')) return json({ OWED: 1, PENDING: 1, PARTIAL: 0, PAID: 0, REFUND: 0, TO_REVIEW: 2 })
        if (path.endsWith('/file'))
          return receiptStatus === 200 ? new Response('PNG') : json({ status: 404, message: 'Ya no está.', code: 'RECEIPT_NOT_FOUND' }, 404)
        if (path.endsWith('/client-receipts')) return json(receipts, receiptsStatus)
        if (path.startsWith('/api/payments/')) return json({ items: orders, total })
        return json(list)
      }
      if (path.endsWith('/receipt')) {
        sent.push({ method: req.method, path })
        return receiptStatus === 200 ? json(payment()) : json({ status: 409, message: 'Archivo dañado.', code: 'ATTACHMENT_TYPE' }, receiptStatus)
      }
      sent.push({ method: req.method, path, body: JSON.parse(await req.text()) })
      return writeStatus === 200 ? json(payment()) : json({ status: 409, message: 'Los abonos de la orden cambiaron.', code: 'PAYMENTS_CHANGED' }, writeStatus)
    }),
  )
  return sent
}
const writes = (sent: { method: string }[]) => sent.filter((s) => s.method !== 'GET')
const closed = () => vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const pdf = new File(['%PDF-1.7'], 'pago.pdf', { type: 'application/pdf' })

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockClear()
})

describe('pagos de la orden', () => {
  it('avisa lo que falta para la mitad y anota el pago del 50 %', async () => {
    const sent = serve([])
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    expect(screen.getByText('Falta abono: $150.000 para el 50 %.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Anotar abono' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByLabelText('Valor en pesos')).toHaveValue('150.000')
    await user.click(dialog.getByRole('button', { name: 'Guardar abono' }))
    await closed()
    expect(writes(sent)).toEqual([
      { method: 'POST', path: '/api/orders/o1/payments', body: { amount: 150000, paidOn: expect.any(String), method: 'TRANSFER' } },
    ])
  })

  it('con otro valor se escribe cuánto y cómo, y no pasa del saldo', async () => {
    const sent = serve([])
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(screen.getByRole('button', { name: 'Anotar abono' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByLabelText('Otro valor'))
    await user.type(dialog.getByLabelText('Valor en pesos'), '400.000')
    await user.selectOptions(dialog.getByLabelText('Forma de pago'), 'OTHER')
    await user.click(dialog.getByRole('button', { name: 'Guardar abono' }))
    expect(dialog.getByText('No puede ser mayor que el saldo: $300.000.')).toBeInTheDocument()
    expect(dialog.getByText('Escribe cómo pagó.')).toBeInTheDocument()
    expect(writes(sent)).toEqual([])
    await user.clear(dialog.getByLabelText('Valor en pesos'))
    await user.type(dialog.getByLabelText('Valor en pesos'), '80.000')
    await user.type(dialog.getByLabelText('Referencia'), 'Cheque')
    await user.click(dialog.getByRole('button', { name: 'Guardar abono' }))
    await closed()
    expect(writes(sent)[0]).toMatchObject({ body: { amount: 80000, method: 'OTHER', reference: 'Cheque' } })
  })

  it('si el comprobante falla, el abono queda y lo dice', async () => {
    const sent = serve([], { receiptStatus: 422 })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(screen.getByRole('button', { name: 'Anotar abono' }))
    await user.upload(screen.getByLabelText('Comprobante'), pdf)
    await user.click(screen.getByRole('button', { name: 'Guardar abono' }))
    await closed()
    expect(writes(sent).map((s) => s.method)).toEqual(['POST', 'PUT'])
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'warn', title: 'El abono quedó anotado, pero sin comprobante' }))
  })

  it('un abono se anula con motivo; el anulado sigue a la vista', async () => {
    const voided = { at: '2026-12-21T15:00:00.000Z', by: 'Camila', reason: 'Era de otra orden' }
    const sent = serve([payment(), payment({ id: 'a2', amount: 70000, voided })])
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    expect(await screen.findByText('Sin comprobante')).toBeInTheDocument()
    expect(screen.getByText('$70.000')).toHaveClass('line-through')
    expect(screen.getByText(/Anulado por Camila .*Era de otra orden/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular abono de $70.000' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Anular abono de $50.000' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Anular abono' }))
    expect(dialog.getByText('Escribe de 3 a 200 caracteres.')).toBeInTheDocument()
    await user.type(dialog.getByLabelText('Motivo'), 'Repetido')
    await user.click(dialog.getByRole('button', { name: 'Anular abono' }))
    await closed()
    expect(writes(sent)).toEqual([{ method: 'POST', path: '/api/orders/o1/payments/a1/void', body: { reason: 'Repetido' } }])
  })

  it('el comprobante se sube después, y uno que no sirve no se envía', async () => {
    const sent = serve([payment()])
    renderWithQueries(<OrderPayments o={order()} />)
    const input = await screen.findByLabelText('Archivo del comprobante de $50.000')
    fireEvent.change(input, { target: { files: [new File(['x'], 'nota.txt', { type: 'text/plain' })] } })
    expect(screen.getByText('Solo se aceptan PDF, PNG o JPG.')).toBeInTheDocument()
    expect(writes(sent)).toEqual([])
    fireEvent.change(input, { target: { files: [pdf] } })
    await vi.waitFor(() => expect(writes(sent)).toEqual([{ method: 'PUT', path: '/api/orders/o1/payments/a1/receipt' }]))
  })

  it('el comprobante se descarga con su nombre, y si ya no está lo dice', async () => {
    const receipt = { name: 'pago.pdf', mimeType: 'application/pdf' }
    serve([payment({ receipt })])
    const first = renderWithQueries(<OrderPayments o={order()} />)
    await first.user.click(await screen.findByRole('button', { name: 'Descargar comprobante de $50.000' }))
    await vi.waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'pago.pdf'))
    expect(screen.queryByText('Sin comprobante')).not.toBeInTheDocument()
    first.unmount()
    serve([payment({ receipt })], { receiptStatus: 404 })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Descargar comprobante de $50.000' }))
    expect(await screen.findByText('El archivo ya no está.')).toBeInTheDocument()
  })

  it('si el servidor no lo acepta, la ventana sigue abierta con el motivo', async () => {
    serve([payment()], { writeStatus: 409 })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(screen.getByRole('button', { name: 'Anotar abono' }))
    fireEvent.change(screen.getByLabelText('Día en que pagó'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('button', { name: 'Guardar abono' }))
    expect(await screen.findByText('Los abonos de la orden cambiaron.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByRole('button', { name: 'Anular abono de $50.000' }))
    await user.type(screen.getByLabelText('Motivo'), 'Repetido')
    await user.click(screen.getByRole('button', { name: 'Anular abono' }))
    expect(await screen.findByText('Los abonos de la orden cambiaron.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Volver' }))
    await closed()
  })

  it('cancelada no recibe abonos y dice cuánto devolver', () => {
    serve([])
    renderWithQueries(<OrderPayments o={order({ cancellation: { at: '', reason: 'No va' }, balance: { ...balance, paid: 80000, due: 0, toReturn: 80000 } })} />)
    expect(screen.getByText(/Por devolver al cliente: \$80.000/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anotar abono' })).not.toBeInTheDocument()
  })
})

describe('comprobantes que subió el cliente', () => {
  const receipt = (over: Partial<ClientReceiptApi> = {}): ClientReceiptApi => ({
    id: 'r1',
    name: 'pago.png',
    mimeType: 'image/png',
    sentAt: '2026-12-29T15:00:00.000Z',
    state: 'WAITING',
    rejection: null,
    ...over,
  })

  it('el que sirve se anota como abono, con su archivo', async () => {
    const sent = serve([], { receipts: [receipt(), receipt({ id: 'r2', name: 'anotado.png', state: 'RECORDED' })] })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Descargar pago.png' }))
    await vi.waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'pago.png'))
    expect(screen.queryByText('anotado.png')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Anotar este abono' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.queryByLabelText('Comprobante')).not.toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Guardar abono' }))
    await closed()
    expect(writes(sent)).toEqual([
      { method: 'POST', path: '/api/orders/o1/payments', body: { amount: 150000, paidOn: expect.any(String), method: 'TRANSFER', clientReceiptId: 'r1' } },
    ])
  })

  it('el que no sirve pide el motivo que lee el cliente', async () => {
    const sent = serve([], { receipts: [receipt()] })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'No sirve' }))
    await user.click(screen.getByRole('button', { name: 'Guardar motivo' }))
    expect(screen.getByText('Escribe de 3 a 200 caracteres.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Motivo'), 'No se lee')
    await user.click(screen.getByRole('button', { name: 'Guardar motivo' }))
    await closed()
    expect(writes(sent)).toEqual([{ method: 'POST', path: '/api/orders/o1/client-receipts/r1/reject', body: { reason: 'No se lee' } }])
  })

  it('muestra por qué no sirvió, y avisa si el archivo no se pudo bajar', async () => {
    const rejection = { at: '2026-12-29T16:00:00.000Z', by: 'Leidy', reason: 'Es de otra cuenta' }
    serve([], { receipts: [receipt({ state: 'REJECTED', rejection })], receiptStatus: 404 })
    const { user } = renderWithQueries(<OrderPayments o={order()} />)
    expect(await screen.findByText(/Leidy dijo que no sirve .*Es de otra cuenta/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'No sirve' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Descargar pago.png' }))
    expect(await screen.findByText('Ya no está.')).toBeInTheDocument()
  })

  it('avisa si no se pudieron consultar', async () => {
    serve([], { receiptsStatus: 500 })
    renderWithQueries(<OrderPayments o={order()} />)
    expect(await screen.findByText(/No se pudo ver si el cliente subió comprobantes/)).toBeInTheDocument()
  })
})

describe('pantalla Pagos', () => {
  it('lista lo que se debe, cambia de grupo, busca y abona sin abrir la orden', async () => {
    const sent = serve([])
    const { user } = renderWithQueries(<PaymentsFromApi />)
    expect((await screen.findAllByText('Dra. Demo')).length).toBeGreaterThan(0)
    expect(sent.some((s) => s.path.startsWith('/api/payments/OWED/orders'))).toBe(true)
    const hash = window.location.hash
    await user.click(screen.getAllByRole('button', { name: 'Abonar a la orden 00015' })[0]!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(window.location.hash).toBe(hash)
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByRole('button', { name: /Por devolver/ }))
    await vi.waitFor(() => expect(sent.some((s) => s.path.startsWith('/api/payments/REFUND/orders'))).toBe(true))
  })

  it('busca, pasa de página y abre la orden', async () => {
    const sent = serve([], { total: 120 })
    const { user } = renderWithQueries(<PaymentsFromApi />)
    expect(await screen.findByText('1–50 de 120 órdenes')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    await user.type(screen.getByPlaceholderText('N.º de orden o cliente…'), 'D015')
    await vi.waitFor(() => expect(sent.some((s) => s.path.includes('number=D015'))).toBe(true))
    await user.click(screen.getAllByText('Dra. Demo')[0]!)
    expect(window.location.hash).toBe('#/ordenes/o1')
  })

  it('sin órdenes, y con una sin precio, lo dice en palabras', async () => {
    serve([], { orders: [], total: 0 })
    const { unmount } = renderWithQueries(<PaymentsFromApi />)
    expect(await screen.findByText('No hay órdenes aquí')).toBeInTheDocument()
    unmount()
    const pricing = { subtotal: 0, prime: 0, discount: null, total: 0, toQuote: 0, unpriced: 1 }
    serve([], { orders: [order({ pricing, balance: { ...balance, due: 0, toHalf: 0, totalIsFinal: false } })] })
    renderWithQueries(<PaymentsFromApi />)
    expect((await screen.findAllByText('Por definir')).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Sin precio/).length).toBeGreaterThan(0)
  })
})
