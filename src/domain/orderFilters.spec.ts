import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { orderStatus } from './rules'
import { EMPTY_FILTERS, activeFilterCount, filterOrders, millingTone } from './orderFilters'

const s = buildSeed()
const ids = (f: Partial<typeof EMPTY_FILTERS>) => filterOrders(s, { ...EMPTY_FILTERS, ...f }).map((o) => o.id)

describe('filterOrders', () => {
  it('sin filtros devuelve todas, de la más reciente a la más antigua (por número)', () => {
    const r = ids({})
    expect(r).toHaveLength(s.orders.length)
    expect(r).toEqual([...r].sort((a, b) => b.localeCompare(a)))
  })

  it('busca por número de orden', () => {
    const o = s.orders[3]
    expect(ids({ q: o.id })).toContain(o.id)
  })

  it('busca por número de disco usado en la orden', () => {
    const rec = s.records.find((r) => r.orderId && !r.voided)!
    expect(ids({ q: rec.discId })).toContain(rec.orderId!)
  })

  it('no considera los discos de registros anulados', () => {
    const rec = s.records.find((r) => r.orderId && !r.voided)!
    const st = { ...s, records: s.records.map((r) => (r.id === rec.id ? { ...r, voided: { at: 'x', reason: 'y' } } : r)) }
    const used = st.records.some((r) => r.orderId === rec.orderId && !r.voided && r.discId === rec.discId)
    const got = filterOrders(st, { ...EMPTY_FILTERS, q: rec.discId }).map((o) => o.id)
    expect(got.includes(rec.orderId!)).toBe(used)
  })

  it('filtra por pago, origen y estado de verificación', () => {
    const o = s.orders[0]
    expect(ids({ payment: o.payment }).every((id) => s.orders.find((x) => x.id === id)!.payment === o.payment)).toBe(true)
    expect(ids({ origin: o.origin }).every((id) => s.orders.find((x) => x.id === id)!.origin === o.origin)).toBe(true)
    const st = orderStatus(s, o)
    expect(ids({ status: st })).toContain(o.id)
  })

  it('filtra por procedimiento, área y rango de fechas', () => {
    const o = s.orders[0]
    expect(ids({ procedure: o.lines[0].procedure })).toContain(o.id)
    expect(ids({ area: s.clients.find((c) => c.id === o.client)!.area })).toContain(o.id)
    const day = o.createdAt.slice(0, 10)
    expect(ids({ from: day, to: day })).toContain(o.id)
    expect(ids({ from: '2999-01-01' })).toEqual([])
  })

  it('«por cotizar» deja solo órdenes con algún procedimiento pendiente de cotización', () => {
    const r = ids({ quote: true })
    expect(r.every((id) => s.orders.find((o) => o.id === id)!.lines.some((l) => l.authStatus === 'pendiente_cotizacion'))).toBe(true)
  })
})

describe('activeFilterCount', () => {
  it('cuenta los filtros activos sin contar la búsqueda de texto', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0)
    expect(activeFilterCount({ ...EMPTY_FILTERS, q: 'x' })).toBe(0)
    expect(activeFilterCount({ ...EMPTY_FILTERS, payment: 'pagada', quote: true })).toBe(2)
  })
})

describe('millingTone', () => {
  it('completa en verde, de más en rojo, el resto sin color', () => {
    expect(millingTone({ valid: 3, authorized: 3 })).toBe('ok')
    expect(millingTone({ valid: 4, authorized: 3 })).toBe('bad')
    expect(millingTone({ valid: 1, authorized: 3 })).toBe('none')
    expect(millingTone({ valid: 0, authorized: 0 })).toBe('none')
  })
})
