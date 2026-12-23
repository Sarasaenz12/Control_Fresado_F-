import { describe, expect, it } from 'vitest'
import {
  PRODUCTION_STATES,
  STATE_LABEL,
  boardTotals,
  filterBoard,
  isLate,
  lateOrders,
  moveOptions,
  reopenReasonError,
  UNASSIGNED,
  unassignedOrders,
  type BoardApi,
  type BoardCardApi,
} from './productionBoardApi'

const card = (over: Partial<BoardCardApi> = {}): BoardCardApi => ({
  orderId: 'o1',
  orderNumber: '00026',
  client: 'Clínica Demo',
  area: 'LAB',
  priority: 'NORMAL',
  receivedAt: '2026-12-19T15:00:00.000Z',
  dueDate: '2026-12-23',
  procedureId: 'p1',
  workType: 'Corona',
  pieces: 2,
  teeth: null,
  color: null,
  changed: null,
  authorization: 'AUTHORIZED',
  blocked: false,
  missingInfo: null,
  technician: { id: 't1', name: 'Edgar' },
  ...over,
})

const board = (over: Partial<BoardApi> = {}): BoardApi => ({ RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [], ...over })

describe('estados', () => {
  it('van en el orden del tablero, con su nombre', () => {
    expect(PRODUCTION_STATES.map((s) => STATE_LABEL[s])).toEqual(['Recibida', 'En producción', 'Lista', 'Entregada'])
  })
})

describe('técnico de la orden', () => {
  const b = board({
    RECEIVED: [card({ orderId: 'o1', procedureId: 'a', technician: null }), card({ orderId: 'o1', procedureId: 'b', technician: null })],
    READY: [card({ orderId: 'o2', procedureId: 'c' }), card({ orderId: 'o3', procedureId: 'd', technician: null })],
  })
  const ids = (technician: string) => Object.values(filterBoard(b, { q: '', area: '', technician })).flatMap((cards) => cards.map((c) => c.procedureId))

  it('cuenta órdenes sin asignar, no tarjetas', () => {
    expect(unassignedOrders(b)).toBe(2)
  })

  it('filtra por técnico o por las que no tienen', () => {
    expect(ids('t1')).toEqual(['c'])
    expect(ids(UNASSIGNED)).toEqual(['a', 'b', 'd'])
    expect(ids('')).toHaveLength(4)
  })
})

describe('moveOptions', () => {
  it('cada estado avanza al siguiente y, desde En producción y Lista, se puede regresar al anterior', () => {
    expect(moveOptions('RECEIVED', card(), 'TECHNICIAN')).toEqual([{ to: 'IN_PRODUCTION', label: 'Pasar a En producción', kind: 'advance' }])
    expect(moveOptions('IN_PRODUCTION', card(), 'TECHNICIAN')).toEqual([
      { to: 'READY', label: 'Marcar Lista', kind: 'advance' },
      { to: 'RECEIVED', label: 'Regresar a Recibida', kind: 'back' },
    ])
    expect(moveOptions('READY', card(), 'TECHNICIAN')).toEqual([
      { to: 'DELIVERED', label: 'Entregar', kind: 'advance' },
      { to: 'IN_PRODUCTION', label: 'Regresar a En producción', kind: 'back' },
    ])
  })

  it('Entregada es final para Edgar; Camila la reabre a Lista con motivo', () => {
    expect(moveOptions('DELIVERED', card(), 'TECHNICIAN')).toEqual([])
    expect(moveOptions('DELIVERED', card(), 'ADMIN')).toEqual([{ to: 'READY', label: 'Reabrir', kind: 'reopen' }])
  })

  it('lo pendiente de cotización no se mueve, ni siquiera para Camila', () => {
    expect(moveOptions('IN_PRODUCTION', card({ blocked: true, authorization: 'PENDING_QUOTE' }), 'ADMIN')).toEqual([])
  })
})

describe('reopenReasonError', () => {
  it('exige de 3 a 200 caracteres, sin contar espacios repetidos', () => {
    expect(reopenReasonError('  a  ')).toBe('Escribe el motivo (3 a 200 caracteres).')
    expect(reopenReasonError('x'.repeat(201))).toBe('Escribe el motivo (3 a 200 caracteres).')
    expect(reopenReasonError('Faltó  pulir')).toBeNull()
  })
})

describe('filterBoard', () => {
  const b = board({
    RECEIVED: [card(), card({ procedureId: 'p2', orderNumber: '00031', client: 'Otro', workType: 'Puente', area: 'CLINIC' })],
    READY: [card({ procedureId: 'p3', workType: 'Incrustación' })],
  })

  it('busca por número de orden, cliente o procedimiento, sin importar tildes ni mayúsculas', () => {
    expect(filterBoard(b, { q: '031', area: '', technician: '' }).RECEIVED.map((c) => c.procedureId)).toEqual(['p2'])
    expect(filterBoard(b, { q: 'incrustacion', area: '', technician: '' }).READY).toHaveLength(1)
    expect(filterBoard(b, { q: 'incrustacion', area: '', technician: '' }).RECEIVED).toHaveLength(0)
  })

  it('filtra por área y conserva el orden del servidor (Prime primero)', () => {
    expect(filterBoard(b, { q: '', area: 'CLINIC', technician: '' }).RECEIVED.map((c) => c.procedureId)).toEqual(['p2'])
    expect(filterBoard(b, { q: '', area: '', technician: '' })).toEqual(b)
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

describe('isLate', () => {
  it('atrasada si la fecha comprometida ya pasó y no se ha entregado', () => {
    expect(isLate('IN_PRODUCTION', card(), '2026-12-24')).toBe(true)
    expect(isLate('READY', card(), '2026-12-23')).toBe(false)
    expect(isLate('RECEIVED', card(), '2026-12-22')).toBe(false)
    expect(isLate('DELIVERED', card(), '2026-12-30')).toBe(false)
  })
})

describe('lateOrders', () => {
  it('una orden por fila, con los procedimientos vencidos sin entregar; la más vencida primero', () => {
    const board: BoardApi = {
      RECEIVED: [card({ procedureId: 'a1', orderId: 'A', orderNumber: '00010', dueDate: '2026-12-18' })],
      IN_PRODUCTION: [
        card({ procedureId: 'a2', orderId: 'A', orderNumber: '00010', dueDate: '2026-12-18' }),
        card({ procedureId: 'b1', orderId: 'B', orderNumber: '00011', client: 'Otra', dueDate: '2026-12-15' }),
      ],
      READY: [card({ procedureId: 'c1', orderId: 'C', orderNumber: '00012', dueDate: '2026-12-20' })],
      DELIVERED: [card({ procedureId: 'd1', orderId: 'D', orderNumber: '00013', dueDate: '2026-12-01' })],
    }
    expect(lateOrders(board, '2026-12-20')).toEqual([
      { orderId: 'B', orderNumber: '00011', client: 'Otra', dueDate: '2026-12-15', procedures: 1 },
      { orderId: 'A', orderNumber: '00010', client: 'Clínica Demo', dueDate: '2026-12-18', procedures: 2 },
    ])
  })
})
