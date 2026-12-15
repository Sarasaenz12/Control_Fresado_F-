import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { applyLineUpdate, applyOrderCreation, applyOrderUpdate, applyPatient } from './orderOps'

const base = buildSeed()
const order = base.orders[0]

describe('applyPatient', () => {
  it('agrega el paciente sin tocar los demás', () => {
    const st = applyPatient(base, { id: 'P-TEST', name: 'Paciente ficticio' })
    expect(st.patients).toHaveLength(base.patients.length + 1)
    expect(st.patients.at(-1)).toEqual({ id: 'P-TEST', name: 'Paciente ficticio' })
  })
})

describe('applyOrderCreation', () => {
  const nueva = { ...order, id: 'ORD-NUEVA' }

  it('crea la orden y la audita con el detalle', () => {
    const st = applyOrderCreation(base, nueva, 'manual')
    expect(st.orders.at(-1)!.id).toBe('ORD-NUEVA')
    expect(st.audit.at(-1)).toMatchObject({ type: 'orden_creada', orderId: 'ORD-NUEVA', detail: 'manual' })
  })

  it('ignora una orden con id repetido (devuelve el mismo estado)', () => {
    expect(applyOrderCreation(base, order, 'x')).toBe(base)
  })

  it('no modifica el estado recibido', () => {
    const before = JSON.stringify(base)
    applyOrderCreation(base, nueva, 'x')
    expect(JSON.stringify(base)).toBe(before)
  })
})

describe('applyOrderUpdate', () => {
  it('aplica los cambios y audita antes/después solo de los campos cambiados', () => {
    const st = applyOrderUpdate(base, order.id, { notes: 'nota nueva' }, 'aclaración')
    expect(st.orders.find((o) => o.id === order.id)!.notes).toBe('nota nueva')
    const log = st.audit.find((a) => a.reason === 'aclaración')!
    expect(log).toMatchObject({ type: 'correccion', orderId: order.id, title: `Orden editada (${order.id})` })
    expect(log.before).toBe(`notes: ${JSON.stringify(order.notes)}`)
    expect(log.after).toBe('notes: "nota nueva"')
  })

  it('usa el título recibido', () => {
    const st = applyOrderUpdate(base, order.id, { notes: 'x' }, 'm', 'Orden reasignada')
    expect(st.audit.some((a) => a.title === `Orden reasignada (${order.id})`)).toBe(true)
  })
})

describe('applyLineUpdate', () => {
  const line = order.lines[0]

  it('reemplaza solo esa línea y audita como corrección si el estado de autorización no cambia', () => {
    const st = applyLineUpdate(base, order.id, { ...line, requested: line.requested + 1 }, 'ajuste')
    const updated = st.orders.find((o) => o.id === order.id)!
    expect(updated.lines[0].requested).toBe(line.requested + 1)
    expect(updated.lines.slice(1)).toEqual(order.lines.slice(1))
    const log = st.audit.find((a) => a.reason === 'ajuste')!
    expect(log.type).toBe('correccion')
    expect(log.after).toContain(`${line.requested + 1} sol.`)
  })

  it('audita como autorización si cambia el estado de autorización', () => {
    const otro = line.authStatus === 'rechazado' ? 'autorizado' : 'rechazado'
    const st = applyLineUpdate(base, order.id, { ...line, authStatus: otro }, 'cambio')
    expect(st.audit.find((a) => a.reason === 'cambio')!.type).toBe('autorizacion')
  })
})
