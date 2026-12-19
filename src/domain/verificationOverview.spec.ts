import { describe, expect, it } from 'vitest'
import { discrepancyKpis, filterDiscrepancies, filterReprocesses, reprocessKpis } from './verificationOverview'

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
