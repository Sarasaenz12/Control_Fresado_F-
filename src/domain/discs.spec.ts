import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { discHistory, discRelations, discStats, filterDiscRows } from './discs'

const s = buildSeed()
const withWork = s.discs.find((d) => s.records.some((r) => r.discId === d.id && !r.voided))!

describe('discStats', () => {
  it('suma unidades y trabajos de fresados y reprocesos, sin contar anulados', () => {
    const st = discStats(s, withWork.id)
    const recs = s.records.filter((r) => r.discId === withWork.id && !r.voided)
    const reps = s.reprocesses.filter((r) => r.discId === withWork.id && !r.voided)
    expect(st.jobs).toBe(recs.length + reps.length)
    expect(st.units).toBe(recs.reduce((a, r) => a + r.qty, 0) + reps.reduce((a, r) => a + r.qty, 0))
    expect(st.last).toBeTruthy()
  })

  it('ignora los registros anulados', () => {
    const voided = { ...s, records: s.records.map((r) => (r.discId === withWork.id ? { ...r, voided: { at: 'x', reason: 'y' } } : r)) }
    expect(discStats(voided, withWork.id).recs).toHaveLength(0)
  })

  it('un disco sin trabajos no tiene último fresado', () => {
    const none = s.discs.find((d) => !s.records.some((r) => r.discId === d.id) && !s.reprocesses.some((r) => r.discId === d.id))!
    expect(discStats(s, none.id)).toMatchObject({ units: 0, jobs: 0, last: undefined })
  })
})

describe('filterDiscRows', () => {
  const none = { q: '', f: {}, st: 'todos' as const }

  it('lista solo discos ya entregados (los disponibles se gestionan por cantidad)', () => {
    const r = filterDiscRows(s, none)
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((x) => x.d.status !== 'disponible')).toBe(true)
  })

  it('filtra por estado', () => {
    expect(filterDiscRows(s, { ...none, st: 'en_uso' }).every((x) => x.d.status === 'en_uso')).toBe(true)
    expect(filterDiscRows(s, { ...none, st: 'retirado' }).every((x) => x.d.status === 'retirado')).toBe(true)
  })

  it('busca por número con o sin «#»', () => {
    const d = s.discs.find((x) => x.number && x.status !== 'disponible')!
    const digits = d.number!.replace('#', '')
    expect(filterDiscRows(s, { ...none, q: '#' + digits }).some((x) => x.d.id === d.id)).toBe(true)
    expect(filterDiscRows(s, { ...none, q: digits }).some((x) => x.d.id === d.id)).toBe(true)
  })

  it('«98x18» equivale a «98×18»', () => {
    expect(filterDiscRows(s, { ...none, q: '98x18' }).length).toBe(filterDiscRows(s, { ...none, q: '98×18' }).length)
  })

  it('filtra por características', () => {
    const d = filterDiscRows(s, none)[0].d
    expect(filterDiscRows(s, { ...none, f: { material: d.material } }).every((x) => x.d.material === d.material)).toBe(true)
    expect(filterDiscRows(s, { ...none, f: { brand: d.brand } }).every((x) => x.d.brand === d.brand)).toBe(true)
    expect(filterDiscRows(s, { ...none, f: { color: d.color } }).every((x) => x.d.color === d.color)).toBe(true)
    expect(filterDiscRows(s, { ...none, f: { thickness: d.thickness } }).every((x) => x.d.thickness === d.thickness)).toBe(true)
  })

  it('una búsqueda sin coincidencias devuelve vacío', () => {
    expect(filterDiscRows(s, { ...none, q: 'zzz-no-existe' })).toEqual([])
  })

  it('ordena por el trabajo o entrega más reciente', () => {
    const r = filterDiscRows(s, none)
    const key = (x: (typeof r)[number]) => x.last ?? x.d.deliveredAt ?? x.d.receivedAt ?? ''
    const keys = r.map(key)
    expect(keys).toEqual(keys.slice().sort((a, b) => b.localeCompare(a)))
  })
})

describe('discHistory', () => {
  it('une fresados y reprocesos, del más reciente al más antiguo, marcando su tipo', () => {
    const d = s.discs.find((x) => s.reprocesses.some((r) => r.discId === x.id && !r.voided))!
    const h = discHistory(s, discStats(s, d.id))
    expect(h.some((x) => x.kind === 'reproceso')).toBe(true)
    expect(h.map((x) => x.date)).toEqual(
      h
        .map((x) => x.date)
        .slice()
        .sort((a, b) => b.localeCompare(a)),
    )
    const rep = h.find((x) => x.kind === 'reproceso')!
    expect(rep.note).toMatch(/^Reproceso · /)
    expect(rep.rec).toBeNull()
  })

  it('los fresados históricos importados dicen su origen', () => {
    const rec = { ...s.records[0], id: 'R-H', source: 'historico' as const, historicSource: 'Hoja X' }
    const st = { recs: [rec], reps: [], units: 0, jobs: 1, last: undefined }
    expect(discHistory(s, st)[0].note).toBe('Histórico importado · Hoja X')
  })
})

describe('discRelations', () => {
  it('lista órdenes, pacientes y clientes sin repetir', () => {
    const st = discStats(s, withWork.id)
    const rel = discRelations(s, st)
    expect(new Set(rel.orders).size).toBe(rel.orders.length)
    expect(new Set(rel.patients).size).toBe(rel.patients.length)
    expect(new Set(rel.clients).size).toBe(rel.clients.length)
    expect(rel.orders.every((o) => s.orders.some((x) => x.id === o))).toBe(true)
  })

  it('los registros históricos sin orden no aportan relaciones', () => {
    const st = { recs: [{ ...s.records[0], orderId: null }], reps: [], units: 0, jobs: 1, last: undefined }
    expect(discRelations(s, st)).toEqual({ orders: [], patients: [], clients: [] })
  })
})
