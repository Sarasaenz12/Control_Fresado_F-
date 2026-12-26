import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { SessionContext } from '../../auth/role'
import { OrderPricing } from './OrderPricing'
import type { OrderApi, ProcedureApi } from '../../services/queries/orders'

vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast: vi.fn() }) }))

const work = (id: string, workType: string, over: Partial<ProcedureApi> = {}): ProcedureApi => ({
  id,
  workType,
  pieces: 1,
  teeth: '11,12,13',
  color: null,
  authorization: 'AUTHORIZED',
  price: { status: 'PRICED', units: 3, unitPrice: 100000, amount: 300000 },
  quote: null,
  ...over,
})

const order = (over: Partial<OrderApi> = {}): OrderApi => ({
  id: 'o1',
  number: '00027',
  client: 'Dra. Demo',
  clientId: 'c1',
  technicianId: null,
  area: 'LAB',
  priority: 'PRIME',
  paymentStatus: 'PENDING',
  balance: { paid: 0, due: 0, toHalf: 0, toReturn: 0, totalIsFinal: true, reported: false },
  receivedAt: '2026-12-15T14:00:00.000Z',
  dueDate: '2026-12-18',
  procedures: [work('p1', 'Corona')],
  pricing: { subtotal: 300000, prime: 90000, discount: null, total: 390000, toQuote: 0, unpriced: 0 },
  countablePieces: 1,
  pendingQuote: false,
  missingInfo: null,
  cancellation: null,
  ...over,
})

function open(o: OrderApi, role: 'ADMIN' | 'RECEPTION' = 'ADMIN') {
  const sent: { method: string; path: string; body?: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const text = await req.text()
      sent.push({ method: req.method, path: new URL(req.url).pathname, ...(text && { body: JSON.parse(text) }) })
      return new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } })
    }),
  )
  const view = renderWithQueries(
    <SessionContext.Provider value={{ id: 'u1', name: 'Prueba', email: 'p@lab.test', role }}>
      <OrderPricing o={o} />
    </SessionContext.Provider>,
  )
  return { ...view, sent }
}
const closed = () => vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

afterEach(() => vi.unstubAllGlobals())

describe('precio de la orden', () => {
  it('muestra la cuenta de cada trabajo, el recargo Prime y el total', () => {
    open(order())
    expect(screen.getByText('3 × $100.000 = $300.000')).toBeInTheDocument()
    expect(screen.getByText('$90.000')).toBeInTheDocument()
    expect(screen.getByText('$390.000')).toBeInTheDocument()
  })

  it('dice lo que falta cotizar, lo que no tiene precio y lo rechazado', () => {
    open(
      order({
        procedures: [
          work('p1', 'Corona', { price: { status: 'TO_QUOTE', units: 1, unitPrice: null, amount: null } }),
          work('p2', 'Carilla', { price: { status: 'NO_PRICE', units: 1, unitPrice: null, amount: null } }),
          work('p3', 'Puente', { authorization: 'REJECTED' }),
        ],
        pricing: { subtotal: 0, prime: 0, discount: null, total: 0, toQuote: 1, unpriced: 1 },
      }),
    )
    expect(screen.getByText('A cotizar')).toBeInTheDocument()
    expect(screen.getByText('Sin precio')).toBeInTheDocument()
    expect(screen.getByText('Rechazado, no se cobra')).toBeInTheDocument()
    expect(screen.getByText(/el total puede cambiar/)).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Poner precio a Carilla'])
  })

  it('recepción corrige la cantidad y no puede hacer descuentos', async () => {
    const { user, sent } = open(order(), 'RECEPTION')
    expect(screen.queryByRole('button', { name: 'Hacer un descuento' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Corregir cantidad de Corona' }))
    const dialog = within(screen.getByRole('dialog'))
    const input = dialog.getByLabelText('Cantidad a cobrar')
    await user.clear(input)
    await user.click(dialog.getByRole('button', { name: 'Guardar' }))
    expect(dialog.getByText('Escribe un número entero de 1 a 999.')).toBeInTheDocument()
    await user.type(input, '2')
    await user.click(dialog.getByRole('button', { name: 'Guardar' }))
    await closed()
    expect(sent).toEqual([{ method: 'PUT', path: '/api/orders/o1/procedures/p1/units', body: { units: 2 } }])
  })

  it('se puede volver a la cantidad que calcula Vantia', async () => {
    const { user, sent } = open(order())
    await user.click(screen.getByRole('button', { name: 'Corregir cantidad de Corona' }))
    await user.click(screen.getByRole('button', { name: 'Volver a la cantidad de Vantia' }))
    await closed()
    expect(sent[0]?.body).toEqual({ units: null })
  })

  it('Camila hace un descuento con su motivo', async () => {
    const { user, sent } = open(order())
    await user.click(screen.getByRole('button', { name: 'Hacer un descuento' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Valor en pesos'), '30.000')
    await user.click(dialog.getByRole('button', { name: 'Guardar descuento' }))
    expect(sent).toEqual([])
    await user.type(dialog.getByLabelText('Motivo'), 'Demora')
    await user.click(dialog.getByRole('button', { name: 'Guardar descuento' }))
    await closed()
    expect(sent).toEqual([{ method: 'PUT', path: '/api/orders/o1/discount', body: { amount: 30000, reason: 'Demora' } }])
  })

  it('el descuento se ve con su motivo y se puede quitar', async () => {
    const pricing = { subtotal: 300000, prime: 0, discount: { amount: 30000, reason: 'Demora' }, total: 270000, toQuote: 0, unpriced: 0 }
    const { user, sent } = open(order({ pricing }))
    expect(screen.getByText('Descuento: Demora')).toBeInTheDocument()
    expect(screen.getByText('−$30.000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar descuento' }))
    await vi.waitFor(() => expect(sent).toEqual([{ method: 'DELETE', path: '/api/orders/o1/discount' }]))
  })

  it('una orden cancelada no se cambia', () => {
    open(order({ cancellation: { at: '2026-12-16T14:00:00.000Z', reason: 'Prueba' } }))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('trabajo sin precio', () => {
  const old = (over: Partial<OrderApi> = {}) =>
    order({ procedures: [work('p1', 'Corona', { price: { status: 'NO_PRICE', units: 3, unitPrice: null, amount: null } })], ...over })
  const catalog = (o: OrderApi) => {
    const sent: unknown[] = []
    const version = { name: 'Corona', active: true, price: 120000 }
    const products = [{ id: 'x', category: 'CROWN', material: null, aestheticLevel: null, hasPhoto: false, versions: { DOCTOR: version } }]
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        const { pathname } = new URL(req.url)
        if (req.method === 'PUT') sent.push([pathname, await req.json()])
        const body = pathname.endsWith('/products') ? products : pathname.endsWith('/clients') ? [{ id: 'c1', type: 'DOCTOR' }] : o
        return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
      }),
    )
    const view = renderWithQueries(
      <SessionContext.Provider value={{ id: 'u1', name: 'Prueba', email: 'p@lab.test', role: 'RECEPTION' }}>
        <OrderPricing o={o} />
      </SessionContext.Provider>,
    )
    return { ...view, sent }
  }
  const path = '/api/orders/o1/procedures/p1/price'

  it('propone el precio de hoy del catálogo y lo guarda', async () => {
    const { user, sent } = catalog(old())
    await user.click(screen.getByRole('button', { name: 'Poner precio a Corona' }))
    await vi.waitFor(() => expect(screen.getByLabelText('Valor por unidad, en pesos')).toHaveValue('120.000'))
    await user.click(screen.getByRole('button', { name: 'Guardar precio' }))
    await closed()
    expect(sent).toEqual([[path, { unitPrice: 120000 }]])
  })

  it('deja escribir el que se cobró, y lo exige si no hay catálogo', async () => {
    const { user, sent } = catalog(old({ clientId: null }))
    await user.click(screen.getByRole('button', { name: 'Poner precio a Corona' }))
    await user.click(screen.getByRole('button', { name: 'Guardar precio' }))
    expect(screen.getByText('Escribe el valor en pesos, sin centavos.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Valor por unidad, en pesos'), '90.000')
    expect(screen.getByText('$270.000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar precio' }))
    await closed()
    expect(sent).toEqual([[path, { unitPrice: 90000 }]])
  })
})
