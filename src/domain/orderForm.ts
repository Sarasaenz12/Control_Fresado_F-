// ===== Borrador de orden: validación y construcción (puras, sin React) =====
import type { AppState, AuthStatus, Order, OrderLine, PaymentStatus } from '../models/types'
import { uid } from './labels'

export type DraftLine = { id: string; procedure: string; requested: string; authorized: string; authStatus: AuthStatus; material: string; teeth: string }
export interface OrderDraft {
  id: string
  date: string
  patientName: string
  client: string
  payment: PaymentStatus
  notes: string
  lines: DraftLine[]
}

export const newDraftLine = (): DraftLine => ({
  id: uid('DL'),
  procedure: '',
  requested: '1',
  authorized: '1',
  authStatus: 'autorizado',
  material: '',
  teeth: '',
})

/** Errores por campo (`id`, `patient`, `client`, `p0`/`r0`/`a0` por línea). Vacío = válido. `lockedId`: edición, el número no cambia. */
export function validateOrderDraft(s: AppState, d: OrderDraft, lockedId: boolean): Record<string, string> {
  const e: Record<string, string> = {}
  if (!/^\d{5}$/.test(d.id)) e.id = 'El número de orden debe tener 5 dígitos (ej. 00042).'
  else if (!lockedId && s.orders.some((o) => o.id === d.id)) e.id = `La orden ${d.id} ya existe. Los números de orden son únicos.`
  if (!d.patientName.trim()) e.patient = 'Indica el paciente.'
  if (!d.client) e.client = 'Selecciona el cliente o doctor.'
  d.lines.forEach((l, i) => {
    if (!l.procedure) e['p' + i] = 'Selecciona el procedimiento.'
    const r = +l.requested
    const a = +l.authorized
    if (!(r > 0) || !Number.isInteger(r)) e['r' + i] = 'Cantidad inválida.'
    if (l.authStatus === 'autorizado' && (!(a > 0) || a > r || !Number.isInteger(a))) e['a' + i] = 'Entre 1 y la cantidad solicitada.'
  })
  return e
}

/** Orden manual a partir de un borrador válido. El paciente nuevo queda como `__new__:nombre` (ver `materializePatient`). */
export function buildOrderFromDraft(s: AppState, d: OrderDraft, time: string): Order {
  const name = d.patientName.trim()
  const pid = s.patients.find((p) => p.name.toLowerCase() === name.toLowerCase())?.id
  return {
    id: d.id,
    createdAt: d.date + 'T' + time,
    patient: pid ?? '__new__:' + name,
    client: d.client,
    origin: 'manual',
    payment: d.payment,
    notes: d.notes || undefined,
    documents: [],
    lines: d.lines.map((l, i): OrderLine => ({
      id: `L${d.id}-${i + 1}`,
      procedure: l.procedure,
      requested: +l.requested,
      authorized: l.authStatus === 'autorizado' ? +l.authorized : 0,
      authStatus: l.authStatus,
      material: l.material || s.catalogs.procedures.find((p) => p.id === l.procedure)?.defaultMaterial,
      teeth: l.teeth || undefined,
    })),
  }
}

/** Resuelve pacientes nuevos creados desde formularios. */
export function materializePatient(s: AppState, o: Order): { order: Order; newPatient?: { id: string; name: string } } {
  if (!o.patient.startsWith('__new__:')) return { order: o }
  const name = o.patient.slice(8)
  const id = 'p' + (s.patients.length + 1) + uid('').slice(-3)
  return { order: { ...o, patient: id }, newPatient: { id, name } }
}
