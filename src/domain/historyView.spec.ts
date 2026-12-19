import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { AppState, AuditEvent, MillingRecord } from '../models/types'
import { filterHistoryEvents, filterHistoryRecords, matchesSearch, recordSource } from './historyView'

const s = buildSeed()
const o = s.orders[0]
const disc = s.discs.find((d) => d.status !== 'disponible')!
const rec = (id: string, p: Partial<MillingRecord>): MillingRecord =>
  ({
    id,
    orderId: o.id,
    lineId: o.lines[0].id,
    procedure: o.lines[0].procedure,
    discId: disc.id,
    qty: 1,
    registeredAt: '2026-12-01T10:00:00',
    source: 'app',
    ...p,
  }) as MillingRecord
const ev = (id: string, p: Partial<AuditEvent>): AuditEvent => ({
  id,
  at: '2026-12-01T10:00:00',
  type: 'verificacion',
  title: 'Verificación',
  orderId: o.id,
  ...p,
})

describe('matchesSearch', () => {
  it('busca en orden, disco, paciente, cliente, procedimientos y texto extra', () => {
    expect(matchesSearch(s, '', o.id)).toBe(true)
    expect(matchesSearch(s, o.id, o.id)).toBe(true)
    expect(matchesSearch(s, 'ZR-ESPECIAL', undefined, 'zr-especial')).toBe(true)
    expect(matchesSearch(s, 'nota rara', undefined, undefined, 'una NOTA RARA')).toBe(true)
    expect(matchesSearch(s, 'zzz-nadie', o.id, disc.id, 'algo')).toBe(false)
  })
})

describe('filterHistoryRecords', () => {
  const st: AppState = {
    ...s,
    records: [
      rec('R1', { registeredAt: '2026-12-01T10:00:00' }),
      rec('R2', { registeredAt: '2026-12-05T10:00:00', voided: { at: '2026-12-06T00:00:00', reason: 'error' } }),
      rec('R3', { registeredAt: '2026-11-01T10:00:00', milledAt: '2026-10-01', procedure: 'otro' }),
    ],
  }
  const run = (p: Partial<Parameters<typeof filterHistoryRecords>[1]>) => filterHistoryRecords(st, { q: '', f: {}, showVoided: true, ...p }).map((r) => r.id)
  it('los más recientes primero; oculta anulados si se pide', () => {
    expect(run({})).toEqual(['R2', 'R1', 'R3'])
    expect(run({ showVoided: false })).toEqual(['R1', 'R3'])
  })
  it('periodo por fecha de fresado (o de registro), material, área y procedimiento', () => {
    expect(run({ f: { from: '2026-11-15' } })).toEqual(['R2', 'R1'])
    expect(run({ f: { to: '2026-10-15' } })).toEqual(['R3'])
    expect(run({ f: { material: disc.material } })).toHaveLength(3)
    expect(run({ f: { material: 'no-existe' } })).toEqual([])
    expect(run({ f: { area: 'no-existe' } })).toEqual([])
    expect(run({ f: { procedure: 'otro' } })).toEqual(['R3'])
  })
})

describe('filterHistoryEvents', () => {
  const st: AppState = {
    ...s,
    audit: [ev('E1', {}), ev('E2', { type: 'pago', at: '2026-12-03T00:00:00' }), ev('E3', { orderId: undefined, at: '2026-11-01T00:00:00' })],
  }
  const run = (p: Partial<Parameters<typeof filterHistoryEvents>[1]>) => filterHistoryEvents(st, { q: '', f: {}, type: '', ...p }).map((e) => e.id)
  it('el más reciente primero; por tipo y periodo', () => {
    expect(run({})).toEqual(['E3', 'E2', 'E1'])
    expect(run({ type: 'pago' })).toEqual(['E2'])
    expect(run({ f: { from: '2026-12-02' } })).toEqual(['E2'])
    expect(run({ f: { to: '2026-11-15' } })).toEqual(['E3'])
  })
  it('los filtros de orden descartan eventos sin orden o que no coinciden', () => {
    const l = o.lines[0]
    expect(run({ f: { procedure: l.procedure } })).toEqual(['E2', 'E1'])
    expect(run({ f: { material: l.material } })).toEqual(['E2', 'E1'])
    expect(run({ f: { procedure: 'no-existe' } })).toEqual([])
    expect(run({ f: { material: 'no-existe' } })).toEqual([])
    expect(run({ f: { area: 'no-existe' } })).toEqual([])
    expect(run({ q: 'zzz-nadie' })).toEqual([])
  })
})

describe('recordSource', () => {
  it('anulado, importado (con su fuente) o del aplicativo', () => {
    expect(recordSource(rec('R', { voided: { at: '2026-12-06T00:00:00', reason: 'error' } }))).toEqual({ tone: 'mute', label: 'Anulado' })
    expect(recordSource(rec('R', { source: 'historico', historicSource: 'Forms · fila 3' }))).toEqual({ tone: 'info', label: 'Forms ' })
    expect(recordSource(rec('R', { source: 'historico' }))).toEqual({ tone: 'info', label: 'Importado' })
    expect(recordSource(rec('R', {}))).toEqual({ tone: 'brand', label: 'Aplicativo' })
  })
})
