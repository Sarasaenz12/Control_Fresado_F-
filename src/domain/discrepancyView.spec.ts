import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { AppState, Discrepancy } from '../models/types'
import { discrepancyCounts, discrepancyEvents, discrepancyLine, filterDiscrepancies, focusStatus } from './discrepancyView'

/** Semilla con discrepancias conocidas sobre sus primeras órdenes. */
function withDiscrepancies(): AppState {
  const s = buildSeed()
  const [a, b] = s.orders
  const base = { authorized: 3, milled: 2, auto: true, notes: undefined }
  const list: Discrepancy[] = [
    { ...base, id: 'D1', orderId: a.id, lineId: a.lines[0].id, type: 'faltante', detectedAt: '2026-12-01', status: 'abierta' },
    { ...base, id: 'D2', orderId: b.id, lineId: b.lines[0].id, type: 'excedente', detectedAt: '2026-12-03', status: 'abierta', milled: 4 },
    { ...base, id: 'D3', orderId: a.id, lineId: 'no-existe', type: 'faltante', detectedAt: '2026-12-02', status: 'resuelta' },
  ]
  return { ...s, discrepancies: list }
}

describe('filterDiscrepancies', () => {
  const s = withDiscrepancies()
  it('por estado y tipo, las más recientes primero', () => {
    expect(filterDiscrepancies(s, { status: 'abierta', type: '', q: '' }).map((d) => d.id)).toEqual(['D2', 'D1'])
    expect(filterDiscrepancies(s, { status: 'todas', type: '', q: '' }).map((d) => d.id)).toEqual(['D2', 'D3', 'D1'])
    expect(filterDiscrepancies(s, { status: 'resuelta', type: '', q: '' }).map((d) => d.id)).toEqual(['D3'])
    expect(filterDiscrepancies(s, { status: 'todas', type: 'excedente', q: '' }).map((d) => d.id)).toEqual(['D2'])
  })
  it('busca por número de orden o paciente', () => {
    const o = s.orders[0]
    expect(filterDiscrepancies(s, { status: 'todas', type: '', q: o.id }).map((d) => d.orderId)).toContain(o.id)
    expect(filterDiscrepancies(s, { status: 'todas', type: '', q: 'zzz-nadie' })).toEqual([])
    const unknown = { ...s, discrepancies: [{ ...s.discrepancies[0], orderId: 'SIN-ORDEN' }] }
    expect(filterDiscrepancies(unknown, { status: 'todas', type: '', q: 'sin-orden' })).toHaveLength(1)
  })
})

describe('discrepancyCounts', () => {
  it('abiertas, faltantes abiertas, otras abiertas y resueltas', () => {
    expect(discrepancyCounts(withDiscrepancies())).toEqual({ open: 2, missing: 1, other: 1, resolved: 1 })
  })
})

describe('discrepancyLine', () => {
  it('orden y procedimiento de la discrepancia (si existen)', () => {
    const s = withDiscrepancies()
    const [d1, , d3] = s.discrepancies
    expect(discrepancyLine(s, d1)).toEqual({ o: s.orders[0], l: s.orders[0].lines[0] })
    expect(discrepancyLine(s, d3).l).toBeUndefined()
    expect(discrepancyLine(s, { ...d1, orderId: 'x' })).toEqual({ o: undefined, l: undefined })
  })
})

describe('focusStatus', () => {
  it('una discrepancia resuelta abre la vista «todas»; si no, «abiertas»', () => {
    const s = withDiscrepancies()
    expect(focusStatus(s, 'D3')).toBe('todas')
    expect(focusStatus(s, 'D1')).toBe('abierta')
    expect(focusStatus(s, undefined)).toBe('abierta')
  })
})

describe('discrepancyEvents', () => {
  it('los últimos 8 cambios de verificación de la orden, el más reciente primero', () => {
    const s = buildSeed()
    const ev = (i: number, type: AppState['audit'][number]['type'], orderId = 'O1') => ({
      id: 'E' + i,
      at: `2026-12-${String(i).padStart(2, '0')}`,
      type,
      title: 't',
      orderId,
    })
    s.audit = [...Array.from({ length: 10 }, (_, i) => ev(i + 1, 'verificacion')), ev(11, 'pago'), ev(12, 'correccion', 'O2')]
    const out = discrepancyEvents(s, 'O1')
    expect(out.map((e) => e.id)).toEqual(['E10', 'E9', 'E8', 'E7', 'E6', 'E5', 'E4', 'E3'])
  })
})
