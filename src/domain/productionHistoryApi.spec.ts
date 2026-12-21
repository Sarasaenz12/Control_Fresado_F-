import { describe, expect, it } from 'vitest'
import { MOVE_KIND_LABEL, historyParams, historySummary, moveKind, type HistoryEntryApi } from './productionHistoryApi'

const entry = (from: HistoryEntryApi['from'], to: HistoryEntryApi['to'], over: Partial<HistoryEntryApi> = {}): HistoryEntryApi => ({
  id: from + to,
  changedAt: '2026-12-19T15:00:00.000Z',
  orderId: 'o1',
  orderNumber: '00026',
  procedureId: 'p1',
  workType: 'Corona',
  pieces: 2,
  from,
  to,
  reason: null,
  changedById: 'u2',
  changedByName: 'Edgar',
  ...over,
})

describe('moveKind', () => {
  it('distingue avance, retroceso y reapertura (salir de Entregada)', () => {
    expect(moveKind(entry('RECEIVED', 'IN_PRODUCTION'))).toBe('advance')
    expect(moveKind(entry('READY', 'DELIVERED'))).toBe('advance')
    expect(moveKind(entry('READY', 'IN_PRODUCTION'))).toBe('back')
    expect(moveKind(entry('DELIVERED', 'READY'))).toBe('reopen')
    expect(MOVE_KIND_LABEL.reopen).toBe('Reapertura')
  })
})

describe('historySummary', () => {
  it('cuenta avances, retrocesos, reaperturas y piezas entregadas del día', () => {
    expect(
      historySummary([
        entry('RECEIVED', 'IN_PRODUCTION'),
        entry('READY', 'DELIVERED', { pieces: 3 }),
        entry('READY', 'DELIVERED', { pieces: null }),
        entry('READY', 'IN_PRODUCTION'),
        entry('DELIVERED', 'READY'),
      ]),
    ).toEqual({ changes: 5, advances: 3, backs: 1, reopens: 1, deliveredPieces: 3 })
  })
})

describe('historyParams', () => {
  it('pide el día y, solo si se elige, la persona', () => {
    expect(historyParams({ date: '2026-12-19', userId: '' })).toEqual({ date: '2026-12-19' })
    expect(historyParams({ date: '2026-12-19', userId: 'u2' })).toEqual({ date: '2026-12-19', userId: 'u2' })
  })
})
