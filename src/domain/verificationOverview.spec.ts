import { describe, expect, it } from 'vitest'
import { discrepancyKpis, filterDiscrepancies, filterReprocesses, reprocessGroups, reprocessKpis, reprocessesSince } from './verificationOverview'

const disc = (orderNumber: string, client: string, difference: number) => ({
  orderNumber,
  client,
  workType: 'Corona',
  difference,
  discrepancy: difference < 0 ? ('SHORTAGE' as const) : ('EXCESS' as const),
})
const rep = (orderNumber: string, reason: string, pieces: number, reverted = false) => ({
  orderNumber,
  client: 'Clínica Demo',
  workType: 'Puente',
  reason,
  pieces,
  revertedAt: reverted ? '2026-12-19T16:00:00Z' : null,
})

describe('discrepancias', () => {
  const items = [disc('00026', 'Clínica Demo Norte', -2), disc('00027', 'Consultorio Demo Sur', 1), disc('00030', 'Clínica Demo Norte', -1)]
  it('indicadores: cuántas, piezas que faltan y piezas que sobran', () => {
    expect(discrepancyKpis(items)).toEqual({ total: 3, missing: 3, extra: 1 })
    expect(discrepancyKpis([])).toEqual({ total: 0, missing: 0, extra: 0 })
  })
  it('filtra por tipo y busca por número o cliente', () => {
    expect(filterDiscrepancies(items, { kind: 'SHORTAGE', q: '' }).map((d) => d.orderNumber)).toEqual(['00026', '00030'])
    expect(filterDiscrepancies(items, { kind: 'EXCESS', q: '' }).map((d) => d.orderNumber)).toEqual(['00027'])
    expect(filterDiscrepancies(items, { kind: '', q: 'norte' }).map((d) => d.orderNumber)).toEqual(['00026', '00030'])
    expect(filterDiscrepancies(items, { kind: '', q: ' 27 ' }).map((d) => d.orderNumber)).toEqual(['00027'])
  })
})

describe('reprocesos', () => {
  const items = [rep('00026', 'Se fracturó', 1), rep('00027', 'Color equivocado', 2), rep('00026', 'Duplicado', 1, true)]
  it('indicadores: vigentes, piezas rehechas vigentes y revertidos', () => {
    expect(reprocessKpis(items)).toEqual({ active: 2, pieces: 3, reverted: 1 })
  })
  it('filtra por estado y busca por número, cliente o motivo', () => {
    expect(filterReprocesses(items, { state: 'active', q: '' })).toHaveLength(2)
    expect(filterReprocesses(items, { state: 'reverted', q: '' }).map((r) => r.reason)).toEqual(['Duplicado'])
    expect(filterReprocesses(items, { state: 'all', q: 'color' }).map((r) => r.reason)).toEqual(['Color equivocado'])
    expect(filterReprocesses(items, { state: 'all', q: '26' })).toHaveLength(2)
  })
})

describe('estadísticas de reprocesos', () => {
  const at = (day: string, reason: string, pieces: number, over: object = {}) => ({
    reason,
    pieces,
    workType: 'Corona',
    discId: 'd1',
    createdAt: `${day}T15:00:00.000Z`,
    revertedAt: null,
    ...over,
  })
  const items = [
    at('2026-12-20', 'Se fracturó', 1),
    at('2026-11-10', 'se fracturo ', 2, { discId: 'd2' }),
    at('2026-12-05', 'Color equivocado', 1, { workType: 'Puente' }),
    at('2026-12-06', 'Duplicado', 9, { revertedAt: '2026-12-07T15:00:00.000Z' }),
  ]
  const groups = (by: Parameters<typeof reprocessGroups>[1]) => reprocessGroups(items, by, (id) => `#${id}`).map((g) => [g.label, g.value])

  it('junta el mismo motivo escrito distinto y no cuenta lo revertido', () => {
    expect(groups('reason')).toEqual([
      ['Se fracturó', 3],
      ['Color equivocado', 1],
    ])
  })
  it('también por trabajo, disco y mes', () => {
    expect(groups('workType')).toEqual([
      ['Corona', 3],
      ['Puente', 1],
    ])
    expect(groups('disc')).toEqual([
      ['#d1', 2],
      ['#d2', 2],
    ])
    expect(groups('month')).toEqual([
      ['nov 2026', 2],
      ['dic 2026', 2],
    ])
  })
  it('un periodo deja los registrados desde ese día', () => {
    expect(reprocessesSince(items, '2026-12-05')).toHaveLength(3)
    expect(reprocessesSince(items, '')).toHaveLength(4)
  })
})
