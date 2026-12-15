import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { applyManualDiscrepancy, applyReprocess, applyReprocessUpdate, applyReprocessVoid, applyDiscrepancyResolution } from './reprocessOps'

const base = buildSeed()
const rp = base.reprocesses[0]
const reasonId = base.catalogs.reasons[0].id
const newReprocess = {
  orderId: rp.orderId,
  lineId: rp.lineId,
  discId: rp.discId,
  qty: 2,
  reason: reasonId,
  result: 'pendiente' as const,
}

describe('applyReprocess', () => {
  it('agrega el reproceso con id y fecha, y lo audita con el motivo del catálogo', () => {
    const st = applyReprocess(base, newReprocess, false)
    expect(st.reprocesses).toHaveLength(base.reprocesses.length + 1)
    const added = st.reprocesses.at(-1)!
    expect(added.id).toMatch(/^RP/)
    expect(added.date).toBeTruthy()
    expect(added.pendingSync).toBeUndefined()
    const log = st.audit.at(-1)!
    expect(log).toMatchObject({ type: 'reproceso', orderId: rp.orderId, detail: base.catalogs.reasons[0].name })
    expect(st.pendingOps).toBe(base.pendingOps)
  })

  it('usa la fecha dada a mediodía', () => {
    const st = applyReprocess(base, { ...newReprocess, date: '2026-01-05' }, false)
    expect(st.reprocesses.at(-1)!.date).toBe('2026-01-05T12:00:00')
  })

  it('sin conexión queda pendiente de sincronizar y suma una operación', () => {
    const st = applyReprocess(base, newReprocess, true)
    expect(st.reprocesses.at(-1)!.pendingSync).toBe(true)
    expect(st.pendingOps).toBe(base.pendingOps + 1)
  })

  it('no modifica el estado recibido', () => {
    const before = JSON.stringify(base)
    applyReprocess(base, newReprocess, true)
    expect(JSON.stringify(base)).toBe(before)
  })
})

describe('applyReprocessUpdate', () => {
  it('aplica los cambios y deja auditoría con antes y después', () => {
    const st = applyReprocessUpdate(base, rp.id, { qty: rp.qty + 1, result: 'no_valido', millingAuthorized: true }, 'ajuste')
    const updated = st.reprocesses.find((x) => x.id === rp.id)!
    expect(updated).toMatchObject({ qty: rp.qty + 1, result: 'no_valido', millingAuthorized: true })
    const log = st.audit.at(-1)!
    expect(log).toMatchObject({ type: 'correccion', orderId: rp.orderId, reason: 'ajuste' })
    expect(log.before).toContain(`${rp.qty} u.`)
    expect(log.after).toContain(`${rp.qty + 1} u. · no_valido · fresado autorizado: sí`)
  })

  it('describe «sin indicar» cuando no hay autorización registrada', () => {
    const seeded = { ...base, reprocesses: base.reprocesses.map((x) => (x.id === rp.id ? { ...x, millingAuthorized: undefined } : x)) }
    const st = applyReprocessUpdate(seeded, rp.id, {}, 'ajuste')
    expect(st.audit.at(-1)!.before).toContain('sin indicar')
    expect(st.audit.at(-1)!.after).toContain('sin indicar')
  })
})

describe('applyReprocessVoid', () => {
  it('marca el reproceso como anulado sin borrarlo y audita el motivo', () => {
    const st = applyReprocessVoid(base, rp.id, 'duplicado')
    expect(st.reprocesses).toHaveLength(base.reprocesses.length)
    expect(st.reprocesses.find((x) => x.id === rp.id)!.voided).toMatchObject({ reason: 'duplicado' })
    expect(st.audit.at(-1)).toMatchObject({ type: 'eliminacion', orderId: rp.orderId, reason: 'duplicado' })
  })
})

describe('applyManualDiscrepancy', () => {
  const d = { orderId: rp.orderId, lineId: rp.lineId, type: 'manual' as const, notes: 'revisar', authorized: 2, milled: 1 }

  it('abre una discrepancia manual y la audita', () => {
    const st = applyManualDiscrepancy(base, d)
    const added = st.discrepancies.at(-1)!
    expect(added).toMatchObject({ ...d, status: 'abierta', auto: false })
    expect(added.id).toMatch(/^X/)
    expect(st.audit.at(-1)).toMatchObject({ type: 'discrepancia', orderId: d.orderId, detail: 'revisar' })
  })
})

describe('applyDiscrepancyResolution', () => {
  it('resuelve la discrepancia manual con su resolución y la audita', () => {
    const opened = applyManualDiscrepancy(base, { orderId: rp.orderId, lineId: rp.lineId, type: 'manual', notes: 'x', authorized: 1, milled: 0 })
    const id = opened.discrepancies.at(-1)!.id
    const st = applyDiscrepancyResolution(opened, id, 'se explicó')
    const resolved = st.discrepancies.find((x) => x.id === id)!
    expect(resolved).toMatchObject({ status: 'resuelta', resolution: 'se explicó' })
    expect(resolved.resolvedAt).toBeTruthy()
    expect(st.audit.some((a) => a.reason === 'se explicó' && a.orderId === rp.orderId)).toBe(true)
  })
})
