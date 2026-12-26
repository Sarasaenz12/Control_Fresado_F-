import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { SessionContext } from '../../auth/role'
import { OrderPricing } from './OrderPricing'
import type { OrderApi, ProcedureApi } from '../../services/queries/orders'

vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast: vi.fn() }) }))

const QUOTED = { units: 2, unitPrice: 900000 }
const WORK: Record<string, Partial<ProcedureApi>> = {
  needsValue: { quote: 'NEEDS_VALUE', authorization: 'PENDING_QUOTE', price: { status: 'TO_QUOTE', units: 2, unitPrice: null, amount: null } },
  awaiting: { quote: 'AWAITING_ANSWER', authorization: 'PENDING_QUOTE', price: { status: 'TO_QUOTE', ...QUOTED, amount: null } },
  accepted: { quote: 'ACCEPTED', authorization: 'AUTHORIZED', price: { status: 'PRICED', ...QUOTED, amount: 1800000 } },
}

const order = (work: Partial<ProcedureApi>, over: Partial<OrderApi> = {}): OrderApi => ({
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
  procedures: [{ id: 'p1', workType: 'Barra', pieces: 2, teeth: null, color: null, ...work } as ProcedureApi],
  pricing: { subtotal: 0, prime: 0, discount: null, total: 0, toQuote: 1, unpriced: 0 },
  countablePieces: 2,
  pendingQuote: true,
  missingInfo: null,
  cancellation: null,
  ...over,
})

/** Lo abre Leidy: ella y Camila cotizan igual. `fail` hace fallar los cambios con ese error. */
function open(o: OrderApi, fail?: { code: string; message: string }) {
  const sent: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      sent.push({ method: req.method, path: new URL(req.url).pathname, body: JSON.parse(await req.text()) })
      return new Response(JSON.stringify(fail ? { status: 422, ...fail } : o), { status: fail ? 422 : 200, headers: { 'content-type': 'application/json' } })
    }),
  )
  const view = renderWithQueries(
    <SessionContext.Provider value={{ id: 'u1', name: 'Leidy', email: 'l@lab.test', role: 'RECEPTION' }}>
      <OrderPricing o={o} />
    </SessionContext.Provider>,
  )
  return { ...view, sent }
}
const dialog = () => within(screen.getByRole('dialog'))
const closed = () => vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const QUOTE_URL = '/api/orders/o1/procedures/p1/quote'

afterEach(() => vi.unstubAllGlobals())

describe('cotizar un trabajo', () => {
  it('escribe el valor por unidad y muestra la cuenta antes de guardar', async () => {
    const { user, sent } = open(order(WORK.needsValue!))
    expect(screen.queryByRole('button', { name: /respuesta/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cotizar Barra' }))
    await user.click(dialog().getByRole('button', { name: 'Guardar valor' }))
    expect(dialog().getByText('Escribe el valor en pesos, sin centavos.')).toBeInTheDocument()
    await user.type(dialog().getByLabelText('Valor por unidad, en pesos'), '900.000')
    expect(dialog().getByText('$1.800.000')).toBeInTheDocument()
    await user.click(dialog().getByRole('button', { name: 'Guardar valor' }))
    await closed()
    expect(sent).toEqual([{ method: 'PUT', path: QUOTE_URL, body: { unitPrice: 900000 } }])
  })

  it('anota que el cliente aceptó', async () => {
    const { user, sent } = open(order(WORK.awaiting!))
    expect(screen.getByText('Esperando respuesta')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Anotar respuesta de Barra' }))
    expect(dialog().getByRole('button', { name: 'Guardar respuesta' })).toBeDisabled()
    await user.click(dialog().getByLabelText('El cliente aceptó'))
    await user.click(dialog().getByRole('button', { name: 'Guardar respuesta' }))
    await closed()
    expect(sent).toEqual([{ method: 'POST', path: QUOTE_URL + '/answer', body: { answer: 'ACCEPTED' } }])
  })

  it('aprobar sin preguntarle al cliente pide un motivo', async () => {
    const { user, sent } = open(order(WORK.awaiting!))
    await user.click(screen.getByRole('button', { name: 'Anotar respuesta de Barra' }))
    await user.click(dialog().getByLabelText('Aprobar sin preguntarle'))
    await user.click(dialog().getByRole('button', { name: 'Guardar respuesta' }))
    expect(sent).toEqual([])
    await user.type(dialog().getByLabelText('Motivo'), 'Lo confirmó por teléfono')
    await user.click(dialog().getByRole('button', { name: 'Guardar respuesta' }))
    await closed()
    expect(sent[0]?.body).toEqual({ answer: 'APPROVED', reason: 'Lo confirmó por teléfono' })
  })

  it('cambiar un valor aceptado avisa y pide el motivo', async () => {
    const { user, sent } = open(order(WORK.accepted!))
    await user.click(screen.getByRole('button', { name: 'Cambiar valor de Barra' }))
    expect(dialog().getByText(/vuelve a esperar respuesta/)).toBeInTheDocument()
    const input = dialog().getByLabelText('Valor por unidad, en pesos')
    await user.clear(input)
    await user.type(input, '1.100.000')
    await user.type(dialog().getByLabelText('Motivo del cambio'), 'Una pieza más')
    await user.click(dialog().getByRole('button', { name: 'Guardar valor' }))
    await closed()
    expect(sent[0]?.body).toEqual({ unitPrice: 1100000, reason: 'Una pieza más' })
  })

  it('si el servidor no lo permite, dice por qué y no cierra', async () => {
    const { user } = open(order(WORK.awaiting!), { code: 'QUOTE_ALREADY_STARTED', message: 'El trabajo ya se está haciendo.' })
    await user.click(screen.getByRole('button', { name: 'Anotar respuesta de Barra' }))
    await user.click(dialog().getByLabelText('El cliente no aceptó'))
    await user.click(dialog().getByRole('button', { name: 'Guardar respuesta' }))
    expect(await dialog().findByText('El trabajo ya se está haciendo.')).toBeInTheDocument()
  })

  it('en una orden cancelada no se cotiza', () => {
    open(order(WORK.needsValue!, { cancellation: { at: '2026-12-16T14:00:00.000Z', reason: 'Prueba' } }))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
