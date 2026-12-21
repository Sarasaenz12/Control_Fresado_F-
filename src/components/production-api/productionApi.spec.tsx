import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { ProductionBoardFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const card = (procedureId: string, over: object = {}) => ({
  orderId: 'o-' + procedureId,
  orderNumber: '000' + procedureId.slice(1).padStart(2, '0'),
  client: 'Clínica Demo',
  area: 'LAB',
  priority: 'NORMAL',
  receivedAt: '2026-12-19T15:00:00.000Z',
  procedureId,
  workType: 'Corona',
  pieces: 2,
  authorization: 'AUTHORIZED',
  blocked: false,
  ...over,
})

/** Servidor simulado del tablero: mover una tarjeta la cambia de columna; `fail` hace fallar el siguiente movimiento. */
function server() {
  const board: Record<string, ReturnType<typeof card>[]> = {
    RECEIVED: [card('p1', { priority: 'PRIME' }), card('p2', { workType: 'Puente', client: 'Otro', area: 'CLINIC' })],
    IN_PRODUCTION: [card('p3', { blocked: true, authorization: 'PENDING_QUOTE', workType: 'Carilla' })],
    READY: [],
    DELIVERED: [],
  }
  const state = { fail: false, moves: [] as unknown[] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      if (req.method === 'GET') return json(200, board)
      const body = await req.json()
      const [, , , , , , procedureId] = new URL(req.url).pathname.split('/')
      state.moves.push({ procedureId, ...body })
      if (state.fail)
        return json(422, { status: 422, code: 'PROCEDURE_NOT_AUTHORIZED', message: 'El procedimiento está pendiente de cotización: no se puede mover.' })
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
})

const column = (label: string) => screen.getByRole('region', { name: label })
const cardOf = (text: string) => screen.getByText(text).closest('[data-card]') as HTMLElement

describe('ProductionBoardFromApi', () => {
  it('muestra las cuatro columnas con sus tarjetas, piezas y la prioridad', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00001')
    expect(within(column('Recibida')).getByText('Orden 00001')).toBeInTheDocument()
    expect(within(column('Recibida')).getByText('2 tarjetas · 4 piezas')).toBeInTheDocument()
    expect(within(cardOf('Orden 00001')).getByText('Prime')).toBeInTheDocument()
    expect(within(column('Lista')).getByText('Sin tarjetas')).toBeInTheDocument()
    expect(within(column('Entregada')).getByText('Sin tarjetas')).toBeInTheDocument()
  })

  it('lo pendiente de cotización se ve pero no tiene botón para avanzar', async () => {
    server()
    renderWithQueries(<ProductionBoardFromApi />)
    await screen.findByText('Orden 00003')
    const blocked = cardOf('Orden 00003')
    expect(within(blocked).getByText('Pendiente de cotización')).toBeInTheDocument()
    expect(within(blocked).queryByRole('button')).not.toBeInTheDocument()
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
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'bad', body: 'El procedimiento está pendiente de cotización: no se puede mover.' })),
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
})
