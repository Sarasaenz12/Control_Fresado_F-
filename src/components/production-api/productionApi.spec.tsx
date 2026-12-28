import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { fdate } from '../../domain/labels'
import { ProductionBoardFromApi } from '.'

const toast = vi.fn()
// Rol de la sesión: Edgar (laboratorio) por defecto; cada prueba de Camila lo cambia.
const session = vi.hoisted(() => ({ role: 'TECHNICIAN' as 'ADMIN' | 'RECEPTION' | 'TECHNICIAN' }))
vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'X', email: 'x@lab.test', role: session.role } }) }))
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const card = (procedureId: string, over: object = {}) => ({
  orderId: 'o-' + procedureId,
  orderNumber: '000' + procedureId.slice(1).padStart(2, '0'),
  client: 'Clínica Demo',
  area: 'LAB',
  priority: 'NORMAL',
  receivedAt: '2026-12-19T15:00:00.000Z',
  dueDate: '2099-12-31',
  procedureId,
  workType: 'Corona',
  pieces: 2,
  teeth: null as string | null,
  color: null as string | null,
  changed: null as string | null,
  authorization: 'AUTHORIZED',
  missingInfo: null as string | null,
  technician: { id: 't1', name: 'Edgar' } as { id: string; name: string } | null,
  ...over,
})

/** Servidor simulado del tablero: mover una tarjeta la cambia de columna; `fail` hace fallar el siguiente movimiento. */
function server() {
  const board: Record<string, ReturnType<typeof card>[]> = {
    RECEIVED: [card('p1', { priority: 'PRIME' }), card('p2', { workType: 'Puente', client: 'Otro', area: 'CLINIC', dueDate: '2000-01-03' })],
    IN_PRODUCTION: [
      card('p3', { authorization: 'PENDING_QUOTE', workType: 'Carilla' }),
      card('p4', { missingInfo: 'falta el STL del 22', teeth: '11,21', color: 'A2', changed: 'color: A1 → A2' }),
    ],
    READY: [],
    DELIVERED: [card('p5', { workType: 'Puente', dueDate: '2000-01-03' })],
  }
  const state = { fail: false, moves: [] as unknown[], technicians: [{ id: 't1', name: 'Edgar' }], board }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (path.endsWith('/technicians')) return json(200, state.technicians)
      if (path.endsWith('/brief')) return json(200, { observations: 'Ajustar oclusión', files: [] })
      if (req.method === 'GET') return json(200, board)
      const body = await req.json()
      if (path.endsWith('/technician')) {
        const orderId = path.split('/')[4]
        for (const c of Object.values(board).flat()) if (c.orderId === orderId) c.technician = state.technicians.find((t) => t.id === body.technicianId)!
        return new Response(null, { status: 204 })
      }
      const [, , , , , , procedureId] = new URL(req.url).pathname.split('/')
      state.moves.push({ procedureId, ...body })
      if (state.fail) return json(422, { status: 422, code: 'PROCEDURE_NOT_AUTHORIZED', message: 'El procedimiento está rechazado: no se puede mover.' })
      for (const s of Object.keys(board)) {
        const i = board[s].findIndex((c) => c.procedureId === procedureId)
        if (i >= 0) board[body.state].push(...board[s].splice(i, 1))
      }
      return json(200, { procedureId, state: body.state })
    }),
  )
  return state
}

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
  session.role = 'TECHNICIAN'
})

const column = (label: string) => screen.getByRole('region', { name: label })
const cardOf = (text: string) => screen.getByText(text).closest('[data-card]') as HTMLElement

describe('ProductionBoardFromApi', () => {
  it('cada tarjeta abre las observaciones y los archivos de su orden', async () => {
    server()
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await user.click((await screen.findAllByRole('button', { name: /Observaciones y archivos/ }))[0])
    const modal = within(screen.getByRole('dialog'))
    expect(await modal.findByText('Ajustar oclusión')).toBeInTheDocument()
    await user.click(modal.getByText('Cerrar'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('muestra las cuatro columnas con sus tarjetas, piezas y la prioridad', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    expect(within(column('Recibida')).getByText('Orden 00001')).toBeInTheDocument()
    expect(within(column('Recibida')).getByText('2 tarjetas · 4 piezas')).toBeInTheDocument()
    expect(within(cardOf('Orden 00001')).getByText('Prime')).toBeInTheDocument()
    expect(within(column('Lista')).getByText('Sin tarjetas')).toBeInTheDocument()
  })

  it('cada tarjeta muestra su compromiso; la vencida sin entregar dice «Atrasada»', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00002')
    expect(within(cardOf('Orden 00002')).getByText(/Compromiso/)).toHaveTextContent(fdate('2000-01-03'))
    expect(within(cardOf('Orden 00002')).getByText('Atrasada')).toBeInTheDocument()
    expect(within(cardOf('Orden 00001')).queryByText('Atrasada')).not.toBeInTheDocument()
    // Entregada fuera de plazo: ya no está atrasada.
    expect(within(cardOf('Orden 00005')).queryByText('Atrasada')).not.toBeInTheDocument()
  })

  it('lo pendiente de cotización se ve marcado y avanza como los demás', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00003')
    const quoting = cardOf('Orden 00003')
    expect(within(quoting).getByText('Por cotizar')).toBeInTheDocument()
    expect(within(quoting).getByRole('button', { name: 'Marcar Lista' })).toBeInTheDocument()
  })

  it('la tarjeta de una orden con información pendiente lo avisa con el texto, y se mueve igual', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00004')
    const missing = cardOf('Orden 00004')
    expect(within(missing).getByText('Falta información')).toBeInTheDocument()
    expect(within(missing).getByText('falta el STL del 22')).toBeInTheDocument()
    expect(within(missing).getByRole('button', { name: 'Marcar Lista' })).toBeInTheDocument()
    expect(within(cardOf('Orden 00001')).queryByText('Falta información')).not.toBeInTheDocument()
  })

  it('recepción pasa la orden a otro técnico y filtra por él', async () => {
    session.role = 'RECEPTION'
    const state = server()
    state.technicians.push({ id: 't2', name: 'Otro' })
    state.board.RECEIVED[0].technician = null
    const { user } = renderWithQueries(<ProductionBoardFromApi technician="ninguno" />)
    // Llega filtrado desde el aviso: solo la que no tiene técnico.
    await screen.findByText('Orden 00001')
    expect(screen.queryByText('Orden 00002')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Técnico de la orden 00001' }), 't2')
    await vi.waitFor(() => expect(screen.queryByText('Orden 00001')).not.toBeInTheDocument())
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Orden 00001: ahora es de Otro' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Técnico' }), 't2')
    expect(await screen.findByText('Orden 00001')).toBeInTheDocument()
  })

  it('con un solo técnico y todo asignado no hay nada que repartir; Edgar nunca lo ve', async () => {
    session.role = 'ADMIN'
    server()
    const admin = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    admin.unmount()

    session.role = 'TECHNICIAN'
    server().technicians.push({ id: 't2', name: 'Otro' })
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('avanza una tarjeta a la columna siguiente', async () => {
    const state = server()
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    await user.click(within(cardOf('Orden 00001')).getByRole('button', { name: 'Pasar a En producción' }))
    expect(await within(column('En producción')).findByText('Orden 00001')).toBeInTheDocument()
    expect(state.moves).toEqual([{ procedureId: 'p1', state: 'IN_PRODUCTION' }])
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Orden 00001 · Corona: En producción' }))
  })

  it('si el servidor rechaza el movimiento, lo dice', async () => {
    const state = server()
    state.fail = true
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    await user.click(within(cardOf('Orden 00001')).getByRole('button', { name: 'Pasar a En producción' }))
    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'bad', body: 'El procedimiento está rechazado: no se puede mover.' })),
    )
  })

  it('busca y filtra por área', async () => {
    server()
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    await user.type(screen.getByPlaceholderText(/Orden, cliente o procedimiento/), 'puente')
    expect(within(column('Recibida')).queryByText('Orden 00001')).not.toBeInTheDocument()
    expect(within(column('Recibida')).getByText('Orden 00002')).toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText(/Orden, cliente o procedimiento/))
    await user.click(screen.getByRole('button', { name: 'Laboratorio' }))
    expect(within(column('Recibida')).queryByText('Orden 00002')).not.toBeInTheDocument()
  })

  it('desde En producción se puede regresar a Recibida', async () => {
    const state = server()
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00004')
    await user.click(within(cardOf('Orden 00004')).getByRole('button', { name: 'Regresar a Recibida' }))
    expect(await within(column('Recibida')).findByText('Orden 00004')).toBeInTheDocument()
    expect(state.moves).toEqual([{ procedureId: 'p4', state: 'RECEIVED' }])
  })

  it('Entregada es final para Edgar: su tarjeta no se mueve, solo abre los archivos', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00005')
    expect(
      within(cardOf('Orden 00005'))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Observaciones y archivos'])
  })

  it('Camila reabre una Entregada con motivo obligatorio; vuelve a Lista', async () => {
    session.role = 'ADMIN'
    const state = server()
    const { user } = renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00005')
    await user.click(within(cardOf('Orden 00005')).getByRole('button', { name: 'Reabrir' }))
    await user.click(screen.getByRole('button', { name: 'Reabrir orden' }))
    expect(screen.getByText('Escribe el motivo (3 a 200 caracteres).')).toBeInTheDocument()
    expect(state.moves).toEqual([])
    await user.type(screen.getByLabelText('Motivo'), 'Faltó pulir')
    await user.click(screen.getByRole('button', { name: 'Reabrir orden' }))
    expect(await within(column('Lista')).findByText('Orden 00005')).toBeInTheDocument()
    expect(state.moves).toEqual([{ procedureId: 'p5', state: 'READY', reason: 'Faltó pulir' }])
  })
})

describe('cambios de la orden mientras se produce', () => {
  it('la tarjeta dice dientes y color, y qué cambió', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    const changed = within((await screen.findByText('color: A1 → A2')).closest('[data-card]') as HTMLElement)
    expect(changed.getByText('Cambió la orden:')).toBeInTheDocument()
    expect(changed.getByText('Dientes 11,21 · color A2')).toBeInTheDocument()
    expect(screen.getAllByText('Cambió la orden:')).toHaveLength(1)
  })
})
