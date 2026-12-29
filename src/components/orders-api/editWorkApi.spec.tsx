import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { SessionContext } from '../../auth/role'
import { OrderDetailFromApi } from '.'

vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast: vi.fn() }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const work = (id: string, workType: string) => ({
  id,
  workType,
  pieces: 1,
  teeth: '11',
  color: 'A1',
  authorization: 'AUTHORIZED',
  price: { status: 'NO_PRICE', units: 1, unitPrice: null, amount: null },
})

const product = (name: string, questions: string) => ({
  id: name,
  category: 'CROWN',
  questions,
  material: null,
  aestheticLevel: null,
  hasPhoto: false,
  versions: { DOCTOR: { name, summary: '', description: '', note: null, facts: [], active: true, price: 100000, quoteOnly: false } },
})
const products = [
  product('Corona', 'CROWN'),
  product('Anodizado', 'ANODIZING'),
  product('Encía', 'GINGIVA'),
  product('Chroma', 'ABUTMENT_COLOR'),
  product('Personalizado', 'ABUTMENT'),
]

/** Orden con una corona en Recibida, una carilla en producción y un puente listo. Guarda lo que se le envía. */
function server({
  fail,
  works = ['p1', 'p2', 'p3'],
  cancelled = false,
  number = '00027',
}: { fail?: string; works?: string[]; cancelled?: boolean; number?: string } = {}) {
  const sent: { method: string; path: string; body?: unknown }[] = []
  const order = {
    id: 'o1',
    number,
    client: 'Consultorio Demo',
    clientId: null,
    technicianId: null,
    area: 'LAB',
    priority: 'NORMAL',
    paymentStatus: 'PENDING',
    balance: { paid: 0, due: 0, toHalf: 0, toReturn: 0, totalIsFinal: true, reported: false },
    receivedAt: '2026-12-15T14:00:00.000Z',
    dueDate: '2026-12-18',
    procedures: [work('p1', 'Corona'), work('p2', 'Carilla'), work('p3', 'Puente')].filter((p) => works.includes(p.id)),
    pricing: { subtotal: 0, prime: 0, discount: null, total: 0, toQuote: 0, unpriced: 3 },
    countablePieces: 3,
    pendingQuote: false,
    missingInfo: null,
    cancellation: cancelled ? { at: '2026-12-16T14:00:00.000Z', reason: 'Prueba' } : null,
  }
  const state: Record<string, string> = { p1: 'RECEIVED', p2: 'IN_PRODUCTION', p3: 'READY' }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (path.startsWith('/api/orders/o1/procedures')) {
        sent.push({ method: req.method, path, ...(req.method !== 'DELETE' && { body: await req.json() }) })
        return fail ? json(422, { status: 422, code: 'WORK_ALREADY_DONE', message: fail }) : json(200, order)
      }
      if (path === '/api/products') return json(200, products)
      if (path === '/api/orders/o1') return json(200, order)
      if (path === '/api/order-stages/orders/o1')
        return json(200, {
          stage: 'PENDING',
          procedures: order.procedures.map((p) => ({ procedureId: p.id, state: state[p.id], delivered: false, withDisc: 0 })),
        })
      return json(200, [])
    }),
  )
  return sent
}

// Recepción: no carga los paneles de Camila, que aquí no importan.
const open = () =>
  renderWithQueries(
    <SessionContext.Provider value={{ id: 'u3', name: 'Leidy', email: 'l@lab.test', role: 'RECEPTION' }}>
      <OrderDetailFromApi id="o1" tab="procedimientos" />
    </SessionContext.Provider>,
  )
// La tabla y las tarjetas del celular traen el mismo botón: se usa el primero.
const button = async (name: string) => (await screen.findAllByRole('button', { name }))[0]

afterEach(() => vi.unstubAllGlobals())

describe('cambiar los trabajos de una orden', () => {
  it('recepción cambia el color: se abre con lo que tiene y envía el trabajo completo', async () => {
    const sent = server()
    const { user } = open()
    await user.click(await button('Cambiar Corona'))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.queryByText(/ya lo está haciendo/)).not.toBeInTheDocument()
    expect(dialog.getByLabelText('Dientes 1')).toHaveValue('11')
    await user.clear(dialog.getByLabelText('Dientes 1'))
    await user.type(dialog.getByLabelText('Dientes 1'), '11,12')
    await user.click(dialog.getByRole('button', { name: 'Guardar cambio' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent).toEqual([{ method: 'PUT', path: '/api/orders/o1/procedures/p1', body: { workType: 'Corona', pieces: 1, teeth: '11,12', color: 'A1' } }])
  })

  it('si el técnico ya lo está haciendo avisa antes, y si el servidor no deja, lo dice', async () => {
    server({ fail: 'Ese trabajo ya está listo.' })
    const { user } = open()
    await user.click(await button('Cambiar Carilla'))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText(/ya lo está haciendo/)).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Guardar cambio' }))
    expect(await dialog.findByText('Ese trabajo ya está listo.')).toBeInTheDocument()
  })

  it('pregunta lo mismo que el catálogo según el producto, y envía las respuestas', async () => {
    const sent = server({ number: 'D001' })
    const { user } = open()
    await user.click(await button('Cambiar Corona'))
    const dialog = within(screen.getByRole('dialog'))
    await user.selectOptions(await dialog.findByLabelText('Va sobre 1'), 'Ambas')
    expect(dialog.queryByLabelText('Color del anodizado 1')).not.toBeInTheDocument()
    await user.type(dialog.getByLabelText('Dientes 1'), ',12')
    expect(dialog.getByLabelText('Piezas 1')).toHaveValue(2)
    await user.click(dialog.getByRole('button', { name: '12' }))
    await user.clear(dialog.getByLabelText('Color 1'))
    await user.selectOptions(dialog.getByLabelText('Si falta el color 1'), 'VANTIA hace la toma')
    await user.type(dialog.getByLabelText('Indicaciones 1'), 'Pulir')
    await user.click(dialog.getByRole('button', { name: 'Guardar cambio' }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toEqual({
      workType: 'Corona',
      pieces: 2,
      teeth: '11,12',
      answers: { mounting: 'BOTH', implantTeeth: [12], colorPending: 'VANTIA', notes: 'Pulir' },
    })
  })

  it('otro producto trae otras preguntas', async () => {
    const sent = server({ number: 'D001' })
    const { user } = open()
    await user.click(await button('Agregar trabajo'))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Procedimiento 1'), 'Anodizado')
    await user.selectOptions(await dialog.findByLabelText('Color del anodizado 1'), '17 · Cian')
    expect(dialog.queryByLabelText('Va sobre 1')).not.toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Agregar' }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toEqual({ workType: 'Anodizado', pieces: 1, answers: { anodizing: '17 · Cian' } })
  })

  it('la encía puede esperar el diseño', async () => {
    const sent = server({ number: 'D001' })
    const { user } = open()
    await user.click(await button('Agregar trabajo'))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Procedimiento 1'), 'Encía')
    await user.selectOptions(await dialog.findByLabelText('Cuántos van 1'), 'Esperar el diseño')
    await user.click(dialog.getByRole('button', { name: 'Agregar' }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toEqual({ workType: 'Encía', pieces: 1, answers: { waitsForDesign: true } })
  })

  it('un abutment de dos colores, y uno personalizado con la información del implante', async () => {
    const sent = server({ number: 'D001' })
    const { user } = open()
    const add = async (name: string) => {
      await user.click(await button('Agregar trabajo'))
      const dialog = within(screen.getByRole('dialog'))
      await user.type(dialog.getByLabelText('Procedimiento 1'), name)
      return dialog
    }
    const chroma = await add('Chroma')
    await user.selectOptions(await chroma.findByLabelText('Color del anodizado 1'), '17 · Cian')
    const second = chroma.getByLabelText<HTMLSelectElement>('Segundo color 1')
    expect([...second.options].map((o) => o.value)).not.toContain('17 · Cian')
    const gold = second.options[1]!.value
    await user.selectOptions(second, gold)
    await user.click(chroma.getByRole('button', { name: 'Agregar' }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toEqual({ workType: 'Chroma', pieces: 1, answers: { anodizing: '17 · Cian', secondAnodizing: gold } })
    const custom = await add('Personalizado')
    await user.selectOptions(await custom.findByLabelText('Información del implante 1'), 'Análoga')
    await user.type(custom.getByLabelText('Scan body 1'), 'ABC')
    await user.click(custom.getByRole('button', { name: 'Agregar' }))
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]!.body).toEqual({ workType: 'Personalizado', pieces: 1, answers: { implantInfo: 'ANALOG', scanBody: 'ABC' } })
  })

  it('agrega un trabajo, y no lo envía si falta el procedimiento', async () => {
    const sent = server()
    const { user } = open()
    await user.click(await button('Agregar trabajo'))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Agregar' }))
    expect(dialog.getByText('Escribe el procedimiento.')).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it('quitar pide confirmación', async () => {
    const sent = server()
    const { user } = open()
    await user.click(await button('Quitar Carilla'))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar de la orden' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/orders/o1/procedures/p2' }])
  })

  it('un trabajo listo no se cambia ni se quita', async () => {
    server()
    open()
    await button('Cambiar Corona')
    expect(screen.queryByRole('button', { name: /(Cambiar|Quitar) Puente/ })).not.toBeInTheDocument()
  })

  it('el único trabajo se cambia pero no se quita', async () => {
    server({ works: ['p1'] })
    open()
    await button('Cambiar Corona')
    expect(screen.queryByRole('button', { name: 'Quitar Corona' })).not.toBeInTheDocument()
  })

  it('una orden cancelada no se edita', async () => {
    server({ cancelled: true })
    open()
    await screen.findByText('Orden cancelada')
    expect(screen.queryByRole('button', { name: 'Agregar trabajo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cambiar Corona' })).not.toBeInTheDocument()
  })
})
