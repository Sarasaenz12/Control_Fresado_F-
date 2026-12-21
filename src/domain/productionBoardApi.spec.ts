import { describe, expect, it } from 'vitest'
import { PRODUCTION_STATES, STATE_LABEL, boardTotals, filterBoard, nextMove, type BoardApi, type BoardCardApi } from './productionBoardApi'

const card = (over: Partial<BoardCardApi> = {}): BoardCardApi => ({
  orderId: 'o1',
  orderNumber: '00026',
  client: 'Clínica Demo',
  area: 'LAB',
  priority: 'NORMAL',
  receivedAt: '2026-12-19T15:00:00.000Z',
  procedureId: 'p1',
  workType: 'Corona',
  pieces: 2,
  authorization: 'AUTHORIZED',
  blocked: false,
  ...over,
})

const board = (over: Partial<BoardApi> = {}): BoardApi => ({ RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [], ...over })

describe('estados', () => {
  it('van en el orden del tablero, con su nombre', () => {
    expect(PRODUCTION_STATES.map((s) => STATE_LABEL[s])).toEqual(['Recibida', 'En producción', 'Lista', 'Entregada'])
  })
})

describe('nextMove', () => {
  it('cada estado avanza al siguiente, con el texto de su botón', () => {
    expect(nextMove('RECEIVED', card())).toEqual({ to: 'IN_PRODUCTION', label: 'Pasar a En producción' })
    expect(nextMove('IN_PRODUCTION', card())).toEqual({ to: 'READY', label: 'Marcar Lista' })
    expect(nextMove('READY', card())).toEqual({ to: 'DELIVERED', label: 'Entregar' })
  })

  it('Entregada es el final y lo pendiente de cotización no se mueve', () => {
    expect(nextMove('DELIVERED', card())).toBeNull()
    expect(nextMove('RECEIVED', card({ blocked: true, authorization: 'PENDING_QUOTE' }))).toBeNull()
  })
})

describe('filterBoard', () => {
  const b = board({
    RECEIVED: [card(), card({ procedureId: 'p2', orderNumber: '00031', client: 'Otro', workType: 'Puente', area: 'CLINIC' })],
    READY: [card({ procedureId: 'p3', workType: 'Incrustación' })],
  })

  it('busca por número de orden, cliente o procedimiento, sin importar tildes ni mayúsculas', () => {
    expect(filterBoard(b, { q: '031', area: '' }).RECEIVED.map((c) => c.procedureId)).toEqual(['p2'])
    expect(filterBoard(b, { q: 'incrustacion', area: '' }).READY).toHaveLength(1)
    expect(filterBoard(b, { q: 'incrustacion', area: '' }).RECEIVED).toHaveLength(0)
  })

  it('filtra por área y conserva el orden del servidor (Prime primero)', () => {
    expect(filterBoard(b, { q: '', area: 'CLINIC' }).RECEIVED.map((c) => c.procedureId)).toEqual(['p2'])
    expect(filterBoard(b, { q: '', area: '' })).toEqual(b)
  })
})

describe('boardTotals', () => {
  it('cuenta tarjetas y piezas de cada columna', () => {
    expect(boardTotals(board({ RECEIVED: [card(), card({ pieces: 3 })], READY: [card({ pieces: 1 })] }))).toEqual({
      RECEIVED: { cards: 2, pieces: 5 },
      IN_PRODUCTION: { cards: 0, pieces: 0 },
      READY: { cards: 1, pieces: 1 },
      DELIVERED: { cards: 0, pieces: 0 },
    })
  })
})
