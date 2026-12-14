import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { isMillable, validQty } from './rules'
import { applyDiscCreation, applyDiscEdit, applyRecordCorrection, applyRecordVoid, applyVerification } from './millingOps'

const base = buildSeed()
const order = base.orders.find((o) => o.lines.some((l) => isMillable(base, l) && l.authorized > 0 && validQty(base, l) === 0))!
const line = order.lines.find((l) => isMillable(base, l) && l.authorized > 0 && validQty(base, l) === 0)!
const disc = base.discs.find((d) => d.status === 'en_uso' && d.number)!

const verify = (over: Partial<Parameters<typeof applyVerification>[1]> = {}, pending = false, st = base) =>
  applyVerification(st, { orderId: order.id, lineId: line.id, entries: [{ discId: disc.id, qty: line.authorized }], ...over }, pending)

describe('applyVerification', () => {
  it('registra un fresado por cada disco con cantidad y lo audita', () => {
    const st = verify({
      entries: [
        { discId: disc.id, qty: 1 },
        { discId: base.discs[0].id, qty: 0 },
      ],
      notes: 'ok',
      milledAt: '2026-01-05',
    })
    expect(st.records).toHaveLength(base.records.length + 1)
    const rec = st.records.at(-1)!
    expect(rec).toMatchObject({
      orderId: order.id,
      lineId: line.id,
      procedure: line.procedure,
      discId: disc.id,
      qty: 1,
      source: 'app',
      notes: 'ok',
      milledAt: '2026-01-05',
    })
    expect(rec.pendingSync).toBeUndefined()
    expect(st.audit.some((a) => a.type === 'verificacion' && a.orderId === order.id)).toBe(true)
  })

  it('completar lo autorizado no deja discrepancia abierta de esa línea', () => {
    const st = verify()
    expect(
      validQty(
        st,
        st.orders.find((o) => o.id === order.id)!.lines.find((l) => l.id === line.id)!,
      ),
    ).toBe(line.authorized)
    expect(st.discrepancies.some((d) => d.lineId === line.id && d.status === 'abierta')).toBe(false)
  })

  it('con unidades de más se abre una discrepancia automática', () => {
    const st = verify({ entries: [{ discId: disc.id, qty: line.authorized + 1 }] })
    expect(st.discrepancies.some((d) => d.lineId === line.id && d.status === 'abierta')).toBe(true)
  })

  it('sin conexión marca el registro como pendiente de sincronizar y cuenta la operación', () => {
    const st = verify({}, true)
    expect(st.records.at(-1)!.pendingSync).toBe(true)
    expect(st.pendingOps).toBe(base.pendingOps + 1)
    expect(st.audit.at(-1)!.detail).toContain('guardado sin conexión')
  })

  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(base)
    verify()
    expect(JSON.stringify(base)).toBe(snapshot)
  })
})

describe('applyDiscCreation', () => {
  it('crea un disco histórico en uso sin sumar existencias, con su movimiento de importación y auditoría', () => {
    const { state, discId } = applyDiscCreation(base, { ...disc, id: '#77777', number: '#77777' })
    expect(discId).toBe('D-77777') // el id interno nunca lleva «#»
    const created = state.discs.find((d) => d.id === discId)!
    expect(created).toMatchObject({ status: 'en_uso', number: '#77777' })
    expect(state.movements.at(-1)).toMatchObject({ type: 'importacion', discIds: [discId], fromStatus: null })
    expect(state.audit.at(-1)!.title).toBe('Disco #77777 creado')
  })
})

describe('applyDiscCreation · valores por defecto', () => {
  it('sin estado ni origen queda en uso y de origen manual', () => {
    const { origin: _o, status: _s, createdAt: _c, number: _n, ...rest } = disc
    const { state, discId } = applyDiscCreation(base, { ...rest, id: 'H-1' })
    expect(state.discs.find((d) => d.id === discId)).toMatchObject({ status: 'en_uso', origin: 'manual', number: 'H-1' })
  })
})

describe('applyDiscEdit', () => {
  it('reemplaza el disco y audita con el motivo y el antes/después', () => {
    const edited = { ...disc, notes: 'nota nueva' }
    const st = applyDiscEdit(base, edited, 'corregir nota')
    expect(st.discs.find((d) => d.id === disc.id)!.notes).toBe('nota nueva')
    const a = st.audit.at(-1)!
    expect(a).toMatchObject({ type: 'correccion', reason: 'corregir nota', discId: disc.id })
    expect(JSON.parse(a.before!).notes).toBe(disc.notes)
    expect(JSON.parse(a.after!).notes).toBe('nota nueva')
  })
})

describe('applyRecordCorrection / applyRecordVoid', () => {
  const withRec = verify()
  const rec = withRec.records.at(-1)!

  it('corregir cambia la cantidad, audita antes/después y recalcula discrepancias', () => {
    const st = applyRecordCorrection(withRec, rec.id, { qty: rec.qty + 1 }, 'conteo mal')
    expect(st.records.find((r) => r.id === rec.id)!.qty).toBe(rec.qty + 1)
    const a = st.audit.find((x) => x.type === 'correccion' && x.reason === 'conteo mal')!
    expect(a).toBeDefined()
    expect(a.before).toContain(`${rec.qty} u.`)
    expect(a.after).toContain(`${rec.qty + 1} u.`)
    expect(st.discrepancies.some((d) => d.lineId === line.id && d.status === 'abierta')).toBe(true)
  })

  it('anular es eliminación lógica: el registro sigue, queda marcado y ya no cuenta', () => {
    const st = applyRecordVoid(withRec, rec.id, 'duplicado')
    const r = st.records.find((x) => x.id === rec.id)!
    expect(r.voided).toMatchObject({ reason: 'duplicado' })
    expect(st.records).toHaveLength(withRec.records.length)
    expect(
      validQty(
        st,
        st.orders.find((o) => o.id === order.id)!.lines.find((l) => l.id === line.id)!,
      ),
    ).toBe(0)
    expect(st.audit.some((a) => a.type === 'eliminacion' && a.reason === 'duplicado')).toBe(true)
  })

  it('no modifican el estado recibido', () => {
    const snapshot = JSON.stringify(withRec)
    applyRecordCorrection(withRec, rec.id, { qty: 9 }, 'x')
    applyRecordVoid(withRec, rec.id, 'x')
    expect(JSON.stringify(withRec)).toBe(snapshot)
  })
})
