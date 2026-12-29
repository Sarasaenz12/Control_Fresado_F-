// «Mis pedidos» contra un servidor simulado.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { createApi } from '../../../services/api/client'
import { App } from '../../App'
import { CartProvider } from '../../cart/CartProvider'
import { memoryFileBox } from '../../cart/memoryFileBox.testing'
import type { MyOrder, MyPayments } from '../../domain/myOrders'
import { createAccountService } from '../../services/accountService'
import { createOrdersService } from '../../services/ordersService'
import { createProductsService } from '../../services/productsService'
import { SessionProvider } from '../../session/SessionProvider'

const saved = vi.hoisted(() => vi.fn())
vi.mock('../../../services/download', () => ({ saveBlob: saved }))

const doctor = { email: 'doctora@prueba.test', name: 'Dra. Prueba', type: 'DOCTOR', rethus: '1', address: 'Calle 1', phone: '300' }
const work: MyOrder['works'][number] = {
  id: 'w1',
  workType: 'Corona Zirconio',
  pieces: 2,
  teeth: '11,21',
  color: 'VITA A2',
  details: 'Sobre diente',
  rejected: false,
  state: 'IN_PRODUCTION',
  units: 2,
  amount: 200000,
  quote: null,
}
const makeOrder = (over: Partial<MyOrder> = {}): MyOrder => ({
  id: 'o1',
  number: 'D001',
  receivedAt: '2026-12-28T15:00:00.000Z',
  dueDate: '2026-12-31',
  priority: 'NORMAL',
  state: 'IN_PRODUCTION',
  patientName: 'Paciente Demo',
  missingInfo: null,
  cancellation: null,
  total: 200000,
  totalIsFinal: true,
  paymentStatus: 'PARTIAL',
  due: 150000,
  hasQuoteToAnswer: false,
  works: [work],
  subtotal: 200000,
  prime: 0,
  discount: 0,
  paid: 50000,
  toReturn: 0,
  payments: [{ id: 'p1', amount: 50000, paidOn: '2026-12-28', method: 'TRANSFER' }],
  receipts: [],
  patient: { name: 'Paciente Demo', identification: null },
  observations: null,
  files: [],
  invoice: null,
  ...over,
})

let orders: MyOrder[]
let signedIn: boolean
let verified: boolean
let failing: boolean
let broken: string[]
let answers: unknown[]
let payments: MyPayments
beforeEach(() => {
  orders = [makeOrder()]
  signedIn = true
  verified = true
  failing = false
  broken = []
  answers = []
  payments = { owing: [], payments: [], receipts: [] }
  saved.mockClear()
  localStorage.clear()
  vi.stubGlobal('XMLHttpRequest', FakeUpload)
})

/** El archivo que sube queda en la orden, como en el servidor. */
class FakeUpload {
  upload: { onprogress?: (e: object) => void } = {}
  status = 201
  responseText = '{}'
  withCredentials = false
  onload = () => undefined
  private url = ''
  open(_method: string, url: string) {
    this.url = url
  }
  setRequestHeader = () => undefined
  send(form: FormData) {
    const { name } = form.get('file') as File
    this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 })
    if (broken.includes(name)) this.status = 500
    else if (this.url.endsWith('/me/orders/o1/receipts'))
      orders = orders.map((o) => ({ ...o, receipts: [...o.receipts, { id: name, name, sentAt: '2026-12-29T15:00:00.000Z', rejection: null }] }))
    else orders = orders.map((o) => ({ ...o, files: [...o.files, { id: name, position: o.files.length + 1, name }] }))
    setTimeout(this.onload)
  }
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
async function server(input: RequestInfo | URL, init?: RequestInit) {
  const req = input instanceof Request ? input : new Request(input, init)
  const url = new URL(req.url)
  const path = url.pathname.replace('/api/portal/', '')
  const client = { ...doctor, emailVerified: verified }
  if (path === 'auth/login') signedIn = true
  if (path.startsWith('auth/')) return signedIn ? json(200, { client, accessToken: 't' }) : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
  if (path === 'me/contact') return json(200, { phone: '300 000 0000', email: null, address: null, transferKey: '@llave-demo', hasTransferQr: true })
  if (failing) return json(500, { status: 500, code: 'INTERNAL', message: 'x' })
  if (path === 'me/payments') return json(200, payments)
  if (path === 'me/orders') {
    const offset = Number(url.searchParams.get('offset'))
    return json(200, { items: orders.slice(offset, offset + 2), total: orders.length })
  }
  if (path === 'me/orders/o1/works/w1/quote') {
    const body = JSON.parse(await req.text())
    answers.push(body)
    if (orders[0].works[0].quote?.amount !== body.amount)
      return json(409, { status: 409, code: 'QUOTE_CHANGED', message: 'VANTIA cambió el valor de la cotización.' })
    orders = [makeOrder({ works: [{ ...work, quote: null, rejected: body.answer === 'REJECTED' }] })]
    return new Response(null, { status: 204 })
  }
  if (path.endsWith('/invoice')) return new Response('%PDF', { headers: { 'content-type': 'application/pdf' } })
  const order = orders.find((o) => path === `me/orders/${o.id}`)
  if (order) return json(200, order)
  if (path.startsWith('me/orders/')) return json(404, { status: 404, code: 'ORDER_NOT_FOUND', message: 'El pedido no existe.' })
  return json(200, [])
}
function open(hash = '#/mis-pedidos') {
  window.location.hash = hash
  const api = createApi({ baseUrl: 'http://api.test', sessionPath: '/api/portal/auth', fetch: server as typeof fetch })
  const deps = { service: createAccountService(api), onSessionExpired: () => () => undefined }
  render(
    <SessionProvider deps={deps}>
      <CartProvider fileBox={memoryFileBox()}>
        <App products={createProductsService(api, 'http://api.test')} orders={createOrdersService(api, 'http://api.test')} />
      </CartProvider>
    </SessionProvider>,
  )
  return userEvent.setup()
}
const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name })
const pick = (user: ReturnType<typeof userEvent.setup>, ...files: File[]) => user.upload(screen.getByLabelText('Elegir archivos', { selector: 'input' }), files)

describe('la lista', () => {
  it('muestra en qué va cada pedido y lo que debe, y lo abre', async () => {
    orders = [makeOrder({ missingInfo: 'El STL inferior', hasQuoteToAnswer: true })]
    const user = open()
    const row = await screen.findByRole('link', { name: /D001/ })
    for (const text of ['En producción', 'Paciente Demo', 'Debes 150.000 COP', 'Falta información', 'Tienes una cotización por responder'])
      expect(row).toHaveTextContent(text)
    expect((await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
    await user.click(row)
    await title('Orden D001')
  })

  it('trae más cuando hay muchos', async () => {
    orders = ['1', '2', '3'].map((n) => makeOrder({ id: n, number: `D00${n}`, state: 'DELIVERED', patientName: null }))
    const user = open()
    await screen.findByRole('link', { name: /D002/ })
    expect(screen.queryByRole('link', { name: /D003/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver más pedidos' }))
    await screen.findByRole('link', { name: /D003/ })
    expect(screen.queryByRole('button', { name: 'Ver más pedidos' })).not.toBeInTheDocument()
  })

  it('avisa si no pudo traer más', async () => {
    orders = ['1', '2', '3'].map((n) => makeOrder({ id: n, number: `D00${n}` }))
    const user = open()
    await screen.findByRole('link', { name: /D002/ })
    failing = true
    await user.click(screen.getByRole('button', { name: 'Ver más pedidos' }))
    await screen.findByRole('alert')
  })

  it('sin pedidos lleva a los productos', async () => {
    orders = []
    open()
    await title('Todavía no tienes pedidos')
    expect(screen.getByRole('link', { name: 'Ver los productos' })).toHaveAttribute('href', '#/')
  })

  it('si falla, se puede intentar otra vez', async () => {
    failing = true
    const user = open()
    await title('No pudimos abrir tus pedidos')
    failing = false
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    await title('Tus pedidos')
  })

  it('primero hay que entrar', async () => {
    signedIn = false
    const user = open()
    await screen.findByText('Entra a tu cuenta para ver tus pedidos.')
    await user.type(screen.getByLabelText('Correo'), 'doctora@prueba.test')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-demo')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await title('Tus pedidos')
  })

  it('y confirmar el correo', async () => {
    verified = false
    open()
    await title('Primero confirma tu correo')
    expect(screen.getByRole('button', { name: 'Enviar otra vez' })).toBeInTheDocument()
  })
})

describe('mis pagos', () => {
  const of = { orderId: 'o1', number: 'D001' }

  it('desde la cuenta: lo que debe, lo que está en revisión y lo que ha pagado', async () => {
    payments = {
      owing: [
        { ...of, due: 150000 },
        { orderId: 'o2', number: 'D002', due: null },
      ],
      payments: [{ ...of, id: 'p1', amount: 50000, paidOn: '2026-12-28', method: 'TRANSFER' }],
      receipts: [{ ...of, id: 'r1', sentAt: '2026-12-29T15:00:00.000Z' }],
    }
    const user = open('#/cuenta')
    await user.click(await screen.findByRole('link', { name: /Mis pagos/ }))
    await title('Tus pagos')
    const rows = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('link')
    expect(rows('Lo que debes').map((r) => r.textContent)).toEqual([expect.stringMatching(/D001.*150.000 COP/), expect.stringMatching(/D002.*Por confirmar/)])
    expect(rows('Comprobantes en revisión')[0]).toHaveTextContent('Enviado el 29/12/2026')
    expect(rows('Lo que has pagado')[0]).toHaveTextContent('Transferencia50.000 COP')
    expect((await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
    await user.click(rows('Lo que debes')[0]!)
    await title('Orden D001')
  })

  it('sin pagos lo dice, y si falla se intenta otra vez', async () => {
    failing = true
    const user = open('#/mis-pagos')
    await title('No pudimos abrir tus pagos')
    failing = false
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    expect(await screen.findByText('Todavía no hay pagos anotados.')).toBeInTheDocument()
    expect(screen.getByText('No debes nada.')).toBeInTheDocument()
  })

  it('primero hay que entrar', async () => {
    signedIn = false
    open('#/mis-pagos')
    expect(await screen.findByText('Entra a tu cuenta para ver tus pagos.')).toBeInTheDocument()
  })
})

describe('un pedido', () => {
  it('muestra el avance, los pagos y a dónde transferir lo que falta', async () => {
    orders = [makeOrder({ priority: 'PRIME', prime: 60000, discount: 10000, total: 250000, due: 200000, observations: 'Ajustar oclusión' })]
    open('#/mis-pedidos/o1')
    await title('Orden D001')
    expect(within(screen.getByRole('list', { name: 'En qué va tu orden' })).getByText('En producción')).toHaveAttribute('aria-current', 'step')
    for (const text of [
      '2 × 100.000 COP = 200.000 COP',
      'Dientes 11,21 · VITA A2 · Sobre diente',
      'Recargo Prime (30 %)',
      '− 10.000 COP',
      '250.000 COP',
      'Pago del 28/12/2026 · Transferencia',
      'Te falta pagar',
      'Ajustar oclusión',
    ])
      expect(screen.getByText(text)).toBeInTheDocument()
    expect(await screen.findByText('@llave-demo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Descargar factura' })).not.toBeInTheDocument()
    expect((await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
  })

  it('dice qué falta y qué está por cotizar', async () => {
    orders = [
      makeOrder({
        missingInfo: 'El STL inferior',
        totalIsFinal: false,
        works: [
          { ...work, teeth: null, pieces: 1, amount: null, quote: { amount: 130000 } },
          { ...work, id: 'w2', teeth: null, rejected: true },
        ],
      }),
    ]
    open('#/mis-pedidos/o1')
    await screen.findByText(/El STL inferior/)
    expect(screen.getByText(/lo cotizó en 130.000 COP/)).toBeInTheDocument()
    expect(screen.getByText('No se cobra')).toBeInTheDocument()
    expect(screen.getByText(/el total puede subir/)).toBeInTheDocument()
  })

  it('cancelado: dice por qué, lo que le devuelven, y ya no deja subir archivos', async () => {
    orders = [makeOrder({ cancellation: { at: '2026-12-28T15:00:00.000Z', reason: 'La pidió el doctor' }, due: 0, toReturn: 50000 })]
    open('#/mis-pedidos/o1')
    await screen.findByText(/La pidió el doctor/)
    expect(screen.getByText('VANTIA te devuelve')).toBeInTheDocument()
    expect(screen.queryByText('Archivos')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'En qué va tu orden' })).not.toBeInTheDocument()
  })

  it('pagado, sin saldo que cobrar', async () => {
    orders = [makeOrder({ paymentStatus: 'PAID', due: 0, state: null })]
    open('#/mis-pedidos/o1')
    await screen.findByText('No debes nada')
    expect(screen.queryByText('Paga por transferencia')).not.toBeInTheDocument()
    expect(screen.getByText(/ningún trabajo de esta orden quedó aprobado/)).toBeInTheDocument()
  })

  it('no inventa cuánto falta cuando solo se sabe que pagó una parte', async () => {
    orders = [makeOrder({ due: null, payments: [], total: 0, totalIsFinal: false })]
    open('#/mis-pedidos/o1')
    await screen.findByText(/Pregúntale a VANTIA cuánto te falta/)
    expect(screen.getByText('Por confirmar')).toBeInTheDocument()
  })

  it('sube los archivos que faltaban y dice cuál no se pudo', async () => {
    broken = ['roto.stl']
    const user = open('#/mis-pedidos/o1')
    await screen.findByText('Todavía no has subido archivos.')
    await pick(user, new File(['a'], 'boca.stl'), new File(['b'], 'roto.stl'), new File([], 'vacio.stl'))
    expect(await screen.findByText('boca.stl')).toBeInTheDocument()
    const problems = screen.getAllByRole('alert').map((e) => e.textContent)
    expect(problems.join(' ')).toMatch(/«vacio.stl» está vacío.*«roto.stl» no subió/)
  })

  describe('una cotización', () => {
    const quoted = { ...work, state: 'RECEIVED' as const, amount: null, quote: { amount: 130000 } }

    it('se acepta por el valor que se ve', async () => {
      orders = [makeOrder({ works: [quoted] })]
      const user = open('#/mis-pedidos/o1')
      await user.click(await screen.findByRole('button', { name: 'Acepto el valor' }))
      await vi.waitFor(() => expect(screen.queryByText(/lo cotizó/)).not.toBeInTheDocument())
      expect(answers).toEqual([{ answer: 'ACCEPTED', amount: 130000 }])
    })

    it('no aceptarla se confirma antes', async () => {
      orders = [makeOrder({ works: [quoted] })]
      const user = open('#/mis-pedidos/o1')
      await user.click(await screen.findByRole('button', { name: 'No lo acepto' }))
      await user.click(screen.getByRole('button', { name: 'Volver' }))
      await user.click(screen.getByRole('button', { name: 'No lo acepto' }))
      expect(answers).toEqual([])
      await user.click(screen.getByRole('button', { name: 'Sí, no lo hagan' }))
      expect(await screen.findByText('No se cobra')).toBeInTheDocument()
      expect(answers).toEqual([{ answer: 'REJECTED', amount: 130000 }])
    })

    it('si VANTIA cambió el valor, lo dice', async () => {
      orders = [makeOrder({ works: [quoted] })]
      const user = open('#/mis-pedidos/o1')
      const accept = await screen.findByRole('button', { name: 'Acepto el valor' })
      orders = [makeOrder({ works: [{ ...quoted, quote: { amount: 150000 } }] })]
      await user.click(accept)
      expect(await screen.findByRole('alert')).toHaveTextContent('VANTIA cambió el valor')
    })

    it('de un trabajo empezado solo se puede aceptar', async () => {
      orders = [makeOrder({ works: [{ ...quoted, state: 'READY' }] })]
      open('#/mis-pedidos/o1')
      await screen.findByRole('button', { name: 'Acepto el valor' })
      expect(screen.queryByRole('button', { name: 'No lo acepto' })).not.toBeInTheDocument()
    })
  })

  describe('el comprobante', () => {
    const upload = async (user: ReturnType<typeof userEvent.setup>, file: File) =>
      user.upload(await screen.findByLabelText('Subir comprobante', { selector: 'input' }), file)

    it('se sube y queda en revisión', async () => {
      const user = open('#/mis-pedidos/o1')
      await upload(user, new File(['a'], 'pago.png', { type: 'image/png' }))
      expect(await screen.findByText(/VANTIA lo está revisando/)).toBeInTheDocument()
      expect(screen.getByText('pago.png')).toBeInTheDocument()
    })

    it('dice por qué no sirve uno, antes o después de enviarlo', async () => {
      orders = [makeOrder({ receipts: [{ id: 'r1', name: 'viejo.png', sentAt: '2026-12-29T15:00:00.000Z', rejection: 'No se lee' }] })]
      broken = ['roto.png']
      const user = open('#/mis-pedidos/o1')
      expect(await screen.findByText('No lo pudimos usar: No se lee')).toBeInTheDocument()
      await upload(user, new File([], 'vacio.png', { type: 'image/png' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('está vacío')
      await upload(user, new File(['a'], 'roto.png', { type: 'image/png' }))
      await vi.waitFor(() => expect(screen.getByRole('alert')).not.toHaveTextContent('está vacío'))
    })

    it('no se pide cuando ya está pagado', async () => {
      orders = [makeOrder({ paymentStatus: 'PAID', due: 0 })]
      open('#/mis-pedidos/o1')
      await screen.findByText('No debes nada')
      expect(screen.queryByText('Comprobante de pago')).not.toBeInTheDocument()
    })
  })

  it('descarga la factura, y avisa si no pudo', async () => {
    orders = [makeOrder({ invoice: { version: 1, total: 200000, issuedAt: '2026-12-28T15:00:00.000Z' } })]
    const user = open('#/mis-pedidos/o1')
    await user.click(await screen.findByRole('button', { name: 'Descargar factura' }))
    expect(saved).toHaveBeenCalledWith(expect.anything(), 'Factura-D001.pdf')
    failing = true
    await user.click(screen.getByRole('button', { name: 'Descargar factura' }))
    await screen.findByRole('alert')
  })

  it('el de otro cliente no existe', async () => {
    open('#/mis-pedidos/ajeno')
    await title('No pudimos abrir este pedido')
    expect(screen.getByText('El pedido no existe.')).toBeInTheDocument()
  })
})
