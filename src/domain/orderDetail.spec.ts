import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { MillingRecord } from '../models/types'
import {
  REPROCESS_RESULT,
  batchUnits,
  canVerifyOrder,
  clampQuoteQty,
  discTotals,
  orderDiscrepancies,
  orderHistory,
  orderReprocesses,
  orderTabCounts,
  progressTone,
  recordBatches,
} from './orderDetail'

const s = buildSeed()
const withRecords = s.orders.find((o) => s.records.some((r) => r.orderId === o.id))!

const rec = (p: Partial<MillingRecord>): MillingRecord => ({ ...s.records[0], ...p })

describe('orderTabCounts', () => {
  it('cuenta procedimientos, fresados vigentes, documentos, discrepancias abiertas y reprocesos', () => {
    const o = withRecords
    expect(orderTabCounts(s, o)).toEqual({
      lines: o.lines.length,
      records: s.records.filter((r) => r.orderId === o.id && !r.voided).length,
      documents: o.documents.length,
      openDiscrepancies: s.discrepancies.filter((d) => d.orderId === o.id && d.status === 'abierta').length,
      reprocesses: s.reprocesses.filter((r) => r.orderId === o.id).length,
    })
  })
})

describe('canVerifyOrder', () => {
  it('solo si queda algún procedimiento fresable sin verificar', () => {
    const o = withRecords
    expect(canVerifyOrder(s, { ...o, lines: [] })).toBe(false)
    expect(typeof canVerifyOrder(s, o)).toBe('boolean')
  })
})

describe('progressTone', () => {
  it('rojo con discrepancias, verde completa, marca en otro caso', () => {
    expect(progressTone('discrepancias')).toBe('bad')
    expect(progressTone('completa')).toBe('ok')
    expect(progressTone('pendiente')).toBe('brand')
  })
})

describe('discTotals', () => {
  it('suma las unidades por disco en el orden en que aparecen', () => {
    expect(discTotals([rec({ discId: 'a', qty: 2 }), rec({ discId: 'b', qty: 1 }), rec({ discId: 'a', qty: 3 })])).toEqual([
      ['a', 5],
      ['b', 1],
    ])
    expect(discTotals([])).toEqual([])
  })
})

describe('recordBatches', () => {
  it('agrupa por lote (o por registro suelto), del más reciente al más antiguo', () => {
    const fake = {
      ...s,
      records: [
        rec({ id: 'r1', orderId: 'X', batch: 'B1', registeredAt: '2026-01-01T10:00' }),
        rec({ id: 'r2', orderId: 'X', batch: 'B1', registeredAt: '2026-01-01T10:00' }),
        rec({ id: 'r3', orderId: 'X', batch: undefined, registeredAt: '2026-02-01T10:00' }),
        rec({ id: 'r4', orderId: 'Y', registeredAt: '2026-03-01T10:00' }),
      ],
    }
    const b = recordBatches(fake, 'X')
    expect(b.map(([k, rs]) => [k, rs.map((r) => r.id)])).toEqual([
      ['r3', ['r3']],
      ['B1', ['r1', 'r2']],
    ])
  })

  it('batchUnits no cuenta los anulados', () => {
    expect(batchUnits([rec({ qty: 2 }), rec({ qty: 5, voided: { at: 'x', reason: 'y' } })])).toBe(2)
  })
})

describe('listas de la orden', () => {
  it('discrepancias de la orden, la más reciente primero', () => {
    const o = s.orders.find((x) => s.discrepancies.some((d) => d.orderId === x.id))!
    const list = orderDiscrepancies(s, o.id)
    expect(list.every((d) => d.orderId === o.id)).toBe(true)
    expect(list.map((d) => d.detectedAt)).toEqual(
      list
        .map((d) => d.detectedAt)
        .slice()
        .sort((a, b) => b.localeCompare(a)),
    )
  })

  it('reprocesos de la orden', () => {
    const o = s.orders.find((x) => s.reprocesses.some((r) => r.orderId === x.id))!
    expect(orderReprocesses(s, o.id).every((r) => r.orderId === o.id)).toBe(true)
  })

  it('historial de la orden, el evento más reciente primero', () => {
    const fake = {
      ...s,
      audit: [
        { ...s.audit[0], id: 'e1', orderId: 'X' },
        { ...s.audit[0], id: 'e2', orderId: 'Y' },
        { ...s.audit[0], id: 'e3', orderId: 'X' },
      ],
    }
    expect(orderHistory(fake, 'X').map((e) => e.id)).toEqual(['e3', 'e1'])
  })
})

describe('cotización y reprocesos', () => {
  it('clampQuoteQty deja las unidades entre 1 y las solicitadas', () => {
    expect(clampQuoteQty(0, 4)).toBe(1)
    expect(clampQuoteQty(9, 4)).toBe(4)
    expect(clampQuoteQty(3, 4)).toBe(3)
    expect(clampQuoteQty(Number.NaN, 4)).toBe(1)
  })

  it('REPROCESS_RESULT da texto y tono a cada resultado', () => {
    expect(REPROCESS_RESULT.valido).toEqual({ label: 'Válido', tone: 'ok' })
    expect(REPROCESS_RESULT.no_valido).toEqual({ label: 'No válido', tone: 'bad' })
    expect(REPROCESS_RESULT.pendiente).toEqual({ label: 'Pendiente', tone: 'warn' })
  })
})
