// ===== Operaciones puras de órdenes y pacientes (estado → estado) =====
// Sin React ni servicios: el store solo las aplica. Ver docs/arquitectura.md.
import type { AppState, Order, OrderLine } from '../models/types'
import { auditEvent } from './events'
import { nowIso } from './labels'
import { reconcileDiscrepancies } from './rules'

/** Resume los campos cambiados de una orden para la auditoría («campo: valor · …»). */
function summarize(o: Order, changes: Partial<Order>) {
  return Object.keys(changes)
    .map((k) => `${k}: ${JSON.stringify(o[k as keyof Order])}`)
    .join(' · ')
}

export function applyPatient(st: AppState, p: { id: string; name: string }): AppState {
  return { ...st, patients: [...st.patients, p] }
}

/** Crea la orden; si el id ya existe devuelve el mismo estado (idempotente). */
export function applyOrderCreation(st: AppState, o: Order, detail: string): AppState {
  if (st.orders.some((x) => x.id === o.id)) return st
  return { ...st, orders: [...st.orders, o], audit: [...st.audit, auditEvent({ type: 'orden_creada', title: `Orden ${o.id} creada`, detail, orderId: o.id })] }
}

export function applyOrderUpdate(st: AppState, id: string, changes: Partial<Order>, reason: string, title = 'Orden editada'): AppState {
  const before = st.orders.find((x) => x.id === id)!
  return reconcileDiscrepancies(
    {
      ...st,
      orders: st.orders.map((x) => (x.id === id ? { ...x, ...changes } : x)),
      audit: [
        ...st.audit,
        auditEvent({
          type: 'correccion',
          title: `${title} (${id})`,
          orderId: id,
          reason,
          before: summarize(before, changes),
          after: summarize({ ...before, ...changes }, changes),
        }),
      ],
    },
    nowIso(),
  )
}

export function applyLineUpdate(st: AppState, orderId: string, line: OrderLine, reason: string): AppState {
  const before = st.orders.find((x) => x.id === orderId)!.lines.find((l) => l.id === line.id)!
  return reconcileDiscrepancies(
    {
      ...st,
      orders: st.orders.map((x) => (x.id !== orderId ? x : { ...x, lines: x.lines.map((l) => (l.id === line.id ? line : l)) })),
      audit: [
        ...st.audit,
        auditEvent({
          type: before.authStatus !== line.authStatus ? 'autorizacion' : 'correccion',
          title: `Procedimiento editado (${orderId})`,
          orderId,
          reason,
          before: `${before.requested} sol. / ${before.authorized} aut. · ${before.authStatus}`,
          after: `${line.requested} sol. / ${line.authorized} aut. · ${line.authStatus}`,
        }),
      ],
    },
    nowIso(),
  )
}
