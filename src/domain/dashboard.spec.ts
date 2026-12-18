import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { orderStatus } from './rules'
import { clientOf } from './names'
import { dashboardSummary, greeting, ordersMatching, restockSummary, rowsPerSection } from './dashboard'

const s = buildSeed()

describe('ordersMatching', () => {
  it('sin filtros devuelve todas; filtra por fechas, área, procedimiento y material', () => {
    expect(ordersMatching(s, {})).toHaveLength(s.orders.length)
    const o = s.orders[0]
    const day = o.createdAt.slice(0, 10)
    expect(ordersMatching(s, { from: day, to: day }).every((x) => x.createdAt.startsWith(day))).toBe(true)
    expect(ordersMatching(s, { from: '2999-01-01' })).toEqual([])
    expect(ordersMatching(s, { to: '1999-01-01' })).toEqual([])
    const area = clientOf(s, o.client)!.area
    expect(ordersMatching(s, { area }).every((x) => clientOf(s, x.client)?.area === area)).toBe(true)
    const l = o.lines[0]
    expect(ordersMatching(s, { procedure: l.procedure })).toContain(o)
    expect(ordersMatching(s, { material: l.material })).toContain(o)
    expect(ordersMatching(s, { procedure: 'no-existe' })).toEqual([])
    expect(ordersMatching(s, { material: 'no-existe' })).toEqual([])
  })
})

describe('dashboardSummary', () => {
  it('cuenta estados y lista las pendientes o parciales, las más recientes primero', () => {
    const k = dashboardSummary(s, {})
    const sts = s.orders.map((o) => orderStatus(s, o))
    expect(k.pendiente).toBe(sts.filter((x) => x === 'pendiente').length)
    expect(k.parcial).toBe(sts.filter((x) => x === 'parcial').length)
    expect(k.discrepancias).toBe(sts.filter((x) => x === 'discrepancias').length)
    expect(k.pending).toHaveLength(k.pendiente + k.parcial)
    const dates = k.pending.map((o) => o.createdAt)
    expect(dates.every((d, i) => i === 0 || dates[i - 1] >= d)).toBe(true)
  })
})

describe('greeting', () => {
  it('según la hora', () => {
    expect(greeting(8)).toBe('Buenos días')
    expect(greeting(12)).toBe('Buenas tardes')
    expect(greeting(19)).toBe('Buenas noches')
  })
})

describe('restockSummary', () => {
  it('tono e indicación según agotadas y stock bajo', () => {
    expect(restockSummary(0, 0)).toEqual({ tone: 'ok', hint: 'Existencias suficientes' })
    expect(restockSummary(3, 0)).toEqual({ tone: 'warn', hint: '0 agotada(s) · 3 con stock bajo' })
    expect(restockSummary(3, 1)).toEqual({ tone: 'bad', hint: '1 agotada(s) · 2 con stock bajo' })
  })
})

describe('rowsPerSection', () => {
  it('cada sección muestra al menos una fila y reparte el resto por urgencia, una extra como máximo', () => {
    expect(rowsPerSection([])).toEqual([])
    expect(rowsPerSection([5])).toEqual([2])
    expect(rowsPerSection([1, 1])).toEqual([1, 1])
    expect(rowsPerSection([5, 5, 5, 5])).toEqual([2, 2, 1, 1])
    expect(rowsPerSection([1, 5, 5], 6)).toEqual([1, 2, 2])
    expect(rowsPerSection([5, 5, 5, 5, 5, 5, 5])).toEqual([1, 1, 1, 1, 1, 1, 1])
  })
})
