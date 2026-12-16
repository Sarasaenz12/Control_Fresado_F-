import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { OrderLine } from '../models/types'
import { validQty } from './rules'
import {
  discrepancyLines,
  lineEditPayload,
  millingOrders,
  reprocessLines,
  validateLineEdit,
  validateManualDiscrepancy,
  validateRecordCorrection,
  validateReprocess,
} from './corrections'

const s = buildSeed()
const inUse = s.discs.find((d) => d.status === 'en_uso')!
const available = s.discs.find((d) => d.status === 'disponible')!
const record = s.records.find((r) => !r.voided && s.discs.find((d) => d.id === r.discId)?.status === 'en_uso')!

describe('validateRecordCorrection', () => {
  const base = { qty: String(record.qty + 1), disc: record.discId, milledAt: record.milledAt ?? '', reason: 'Se digitó mal la cantidad' }

  it('una corrección válida no tiene errores', () => {
    expect(validateRecordCorrection(s, record, base)).toEqual({})
  })

  it('exige cantidad entera positiva, disco existente y motivo', () => {
    const e = validateRecordCorrection(s, record, { ...base, qty: '0', disc: 'no-existe', reason: 'x' })
    expect(e.qty).toMatch(/cantidad entera mayor que 0/)
    expect(e.disc).toBe('El disco no existe.')
    expect(e.reason).toMatch(/mínimo 5 caracteres/)
  })

  it('sin cambios no deja guardar', () => {
    const e = validateRecordCorrection(s, record, { ...base, qty: String(record.qty) })
    expect(e.reason).toBe('No hay cambios para guardar.')
  })

  it('cambiar a un disco aún disponible lo rechaza', () => {
    expect(validateRecordCorrection(s, record, { ...base, disc: available.id }).disc).toMatch(/sigue en el inventario disponible/)
  })
})

describe('reprocesos', () => {
  const rec = s.records.find((r) => !r.voided && r.orderId && s.orders.some((o) => o.id === r.orderId))!
  const order = s.orders.find((o) => o.id === rec.orderId)!
  const line = order.lines.find((l) => l.id === rec.lineId)!
  const base = { order, line, qty: '1', disc: inUse.id, date: '2026-12-01', reason: s.catalogs.reasons[0].id, auth: 'si' as const, why: '' }

  it('millingOrders solo lista órdenes con fresados vigentes', () => {
    expect(millingOrders(s).every((o) => s.records.some((r) => r.orderId === o.id && !r.voided))).toBe(true)
  })

  it('reprocessLines solo ofrece procedimientos con unidades válidas', () => {
    expect(reprocessLines(s, order).every((l) => validQty(s, l) > 0)).toBe(true)
    expect(reprocessLines(s, undefined)).toEqual([])
  })

  it('un reproceso completo es válido', () => {
    expect(validateReprocess(s, base)).toEqual({})
  })

  it('exige orden, procedimiento, disco, motivo y autorización', () => {
    const e = validateReprocess(s, { ...base, order: undefined, line: undefined, disc: '', reason: '', auth: '' })
    expect(Object.keys(e).sort()).toEqual(['auth', 'disc', 'line', 'order', 'reason'])
  })

  it('la cantidad no supera las unidades fresadas del procedimiento', () => {
    expect(validateReprocess(s, { ...base, qty: String(validQty(s, line) + 1) }).qty).toMatch(/No puede superar/)
    expect(validateReprocess(s, { ...base, qty: '1.5' }).qty).toBe('Cantidad entera mayor que 0.')
  })

  it('al editar pide el motivo y no revalida el mismo disco', () => {
    const edit = { ...s.reprocesses[0], discId: available.id }
    const e = validateReprocess(s, { ...base, disc: available.id, edit, why: 'no' })
    expect(e.why).toBe('Indica el motivo de la modificación.')
    expect(e.disc).toBeUndefined()
    expect(validateReprocess(s, { ...base, disc: available.id }).disc).toMatch(/sigue en el inventario disponible/)
  })
})

describe('discrepancia manual', () => {
  const o = s.orders.find((x) => discrepancyLines(s, x).length)!

  it('solo procedimientos autorizados que requieren fresado', () => {
    expect(discrepancyLines(s, o).every((l) => l.authStatus === 'autorizado')).toBe(true)
  })

  it('exige procedimiento y una descripción de al menos 5 caracteres', () => {
    const msg = 'Selecciona el procedimiento y describe la inconsistencia.'
    expect(validateManualDiscrepancy(undefined, 'El color no coincide')).toBe(msg)
    expect(validateManualDiscrepancy(o.lines[0], 'x')).toBe(msg)
    expect(validateManualDiscrepancy(o.lines[0], 'El color no coincide')).toBeNull()
  })
})

describe('editar procedimiento', () => {
  const l: OrderLine = { ...s.orders[0].lines[0], requested: 3, authorized: 2, authStatus: 'autorizado' }

  it('valida cantidades, autorizadas y motivo', () => {
    expect(validateLineEdit(l, 'Corrección del doctor')).toBeNull()
    expect(validateLineEdit({ ...l, requested: 0 }, 'Corrección')).toMatch(/cantidades no son válidas/)
    expect(validateLineEdit({ ...l, authorized: 4 }, 'Corrección')).toMatch(/cantidades no son válidas/)
    expect(validateLineEdit({ ...l, authorized: 0 }, 'Corrección')).toMatch(/al menos 1 unidad autorizada/)
    expect(validateLineEdit(l, 'x')).toBe('Indica el motivo de la modificación.')
  })

  it('un procedimiento no autorizado guarda 0 autorizadas', () => {
    expect(lineEditPayload({ ...l, authStatus: 'rechazado' }).authorized).toBe(0)
    expect(lineEditPayload(l).authorized).toBe(2)
  })
})
