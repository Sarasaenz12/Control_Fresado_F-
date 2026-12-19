import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { AppState, Reprocess } from '../models/types'
import { filterReprocesses, reprocessLine, reprocessResult, reprocessStats } from './reprocessView'

const s = buildSeed()
const o = s.orders[0]
const disc = s.discs.find((d) => d.status !== 'disponible')!
const rp = (id: string, p: Partial<Reprocess>): Reprocess => ({
  id,
  orderId: o.id,
  lineId: o.lines[0].id,
  discId: disc.id,
  qty: 1,
  reason: 'm',
  date: '2026-12-01',
  result: 'valido',
  ...p,
})
const st: AppState = {
  ...s,
  reprocesses: [
    rp('P1', { date: '2026-12-01', millingAuthorized: true }),
    rp('P2', { date: '2026-12-05', millingAuthorized: false, qty: 2, result: 'pendiente' }),
    rp('P3', { date: '2026-11-01', voided: { at: '2026-11-02', reason: 'x' }, qty: 5, result: 'pendiente' }),
  ],
}
const run = (f = {}, auth: '' | 'si' | 'no' = '') => filterReprocesses(st, f, auth).map((r) => r.id)

describe('filterReprocesses', () => {
  it('los más recientes primero; por autorización y periodo', () => {
    expect(run()).toEqual(['P2', 'P1', 'P3'])
    expect(run({}, 'si')).toEqual(['P1'])
    expect(run({}, 'no')).toEqual(['P2', 'P3'])
    expect(run({ from: '2026-11-15' })).toEqual(['P2', 'P1'])
    expect(run({ to: '2026-11-15' })).toEqual(['P3'])
  })
  it('por área y material del disco, y por procedimiento original', () => {
    expect(run({ area: disc.area, material: disc.material })).toHaveLength(3)
    expect(run({ area: 'no-existe' })).toEqual([])
    expect(run({ material: 'no-existe' })).toEqual([])
    expect(run({ procedure: o.lines[0].procedure })).toHaveLength(3)
    expect(run({ procedure: 'no-existe' })).toEqual([])
  })
})

describe('reprocessStats', () => {
  it('sin contar anulados: cantidad, unidades, tasa sobre fresado físico y pendientes', () => {
    const list = filterReprocesses(st, {}, '')
    expect(reprocessStats(list, 30)).toEqual({ count: 2, units: 3, rate: '10.0%', pending: 1 })
    expect(reprocessStats(list, 0).rate).toBe('0%')
  })
})

describe('reprocessResult', () => {
  it('anulado, válido, no válido o pendiente', () => {
    expect(reprocessResult(rp('X', { voided: { at: '', reason: '' } }))).toEqual({ tone: 'mute', label: 'Anulado' })
    expect(reprocessResult(rp('X', { result: 'valido' }))).toEqual({ tone: 'ok', label: 'Válido' })
    expect(reprocessResult(rp('X', { result: 'no_valido' }))).toEqual({ tone: 'bad', label: 'No válido' })
    expect(reprocessResult(rp('X', { result: 'pendiente' }))).toEqual({ tone: 'warn', label: 'Pendiente' })
  })
})

describe('reprocessLine', () => {
  it('orden y procedimiento original (si existen)', () => {
    expect(reprocessLine(s, rp('X', {}))).toEqual({ o, l: o.lines[0] })
    expect(reprocessLine(s, rp('X', { orderId: 'no' }))).toEqual({ o: undefined, l: undefined })
  })
})
