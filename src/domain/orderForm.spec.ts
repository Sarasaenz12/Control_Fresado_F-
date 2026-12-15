import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { buildOrderFromDraft, materializePatient, newDraftLine, validateOrderDraft, type OrderDraft } from './orderForm'

const base = buildSeed()
const proc = base.catalogs.procedures.find((p) => p.active)!
const client = base.clients[0]
const free = String(99000 + base.orders.length).padStart(5, '0')

const draft = (over: Partial<OrderDraft> = {}): OrderDraft => ({
  id: free,
  date: '2026-12-01',
  patientName: 'Paciente ficticio',
  client: client.id,
  payment: 'pagada',
  notes: '',
  lines: [{ ...newDraftLine(), procedure: proc.id, requested: '2', authorized: '2' }],
  ...over,
})

describe('newDraftLine', () => {
  it('crea líneas con id único y valores iniciales autorizados', () => {
    const a = newDraftLine()
    const b = newDraftLine()
    expect(a.id).not.toBe(b.id)
    expect(a).toMatchObject({ procedure: '', requested: '1', authorized: '1', authStatus: 'autorizado' })
  })
})

describe('validateOrderDraft', () => {
  it('un borrador correcto no tiene errores', () => {
    expect(validateOrderDraft(base, draft(), false)).toEqual({})
  })

  it('el número de orden debe tener 5 dígitos', () => {
    expect(validateOrderDraft(base, draft({ id: '42' }), false).id).toMatch(/5 dígitos/)
  })

  it('rechaza un número de orden ya existente, salvo que esté bloqueado (edición)', () => {
    const taken = base.orders[0].id
    expect(validateOrderDraft(base, draft({ id: taken }), false).id).toMatch(/ya existe/)
    expect(validateOrderDraft(base, draft({ id: taken }), true).id).toBeUndefined()
  })

  it('exige paciente y cliente', () => {
    const e = validateOrderDraft(base, draft({ patientName: '  ', client: '' }), false)
    expect(e.patient).toBeTruthy()
    expect(e.client).toBeTruthy()
  })

  it('valida cada procedimiento: tipo, cantidad solicitada y autorizada', () => {
    const lines = [
      { ...newDraftLine(), procedure: '', requested: '1', authorized: '1' },
      { ...newDraftLine(), procedure: proc.id, requested: '0', authorized: '1' },
      { ...newDraftLine(), procedure: proc.id, requested: '2', authorized: '3' },
      { ...newDraftLine(), procedure: proc.id, requested: '2', authorized: '1', authStatus: 'pendiente_cotizacion' as const },
    ]
    const e = validateOrderDraft(base, draft({ lines }), false)
    expect(e.p0).toBeTruthy()
    expect(e.r1).toBeTruthy()
    expect(e.a2).toBeTruthy()
    expect(e.a3).toBeUndefined() // la autorizada solo se valida si la línea está autorizada
  })
})

describe('buildOrderFromDraft', () => {
  it('arma una orden manual con líneas numeradas y material por defecto', () => {
    const o = buildOrderFromDraft(base, draft({ notes: 'urgente' }), '10:20:30')
    expect(o).toMatchObject({ id: free, origin: 'manual', payment: 'pagada', notes: 'urgente', documents: [], client: client.id })
    expect(o.createdAt).toBe('2026-12-01T10:20:30')
    expect(o.lines[0]).toMatchObject({ id: `L${free}-1`, procedure: proc.id, requested: 2, authorized: 2, material: proc.defaultMaterial })
  })

  it('reutiliza un paciente existente sin importar mayúsculas; si no, lo marca como nuevo', () => {
    const p = base.patients[0]
    expect(buildOrderFromDraft(base, draft({ patientName: p.name.toUpperCase() }), '00:00:00').patient).toBe(p.id)
    expect(buildOrderFromDraft(base, draft({ patientName: ' Nuevo Paciente ' }), '00:00:00').patient).toBe('__new__:Nuevo Paciente')
  })

  it('una línea no autorizada queda con 0 autorizadas y sin piezas vacías', () => {
    const lines = [{ ...newDraftLine(), procedure: proc.id, requested: '3', authorized: '3', authStatus: 'pendiente_cotizacion' as const, teeth: '' }]
    const l = buildOrderFromDraft(base, draft({ lines }), '00:00:00').lines[0]
    expect(l.authorized).toBe(0)
    expect(l.teeth).toBeUndefined()
  })
})

describe('materializePatient', () => {
  const order = buildOrderFromDraft(base, draft({ patientName: 'Nuevo Paciente' }), '00:00:00')

  it('convierte el paciente nuevo en un registro con id', () => {
    const r = materializePatient(base, order)
    expect(r.newPatient).toMatchObject({ name: 'Nuevo Paciente' })
    expect(r.order.patient).toBe(r.newPatient!.id)
  })

  it('con paciente existente no crea nada', () => {
    const o = { ...order, patient: base.patients[0].id }
    expect(materializePatient(base, o)).toEqual({ order: o })
  })
})
