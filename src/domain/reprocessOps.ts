// ===== Operaciones puras de reprocesos y discrepancias (estado → estado) =====
// Sin React ni servicios: el store solo las aplica. Ver docs/arquitectura.md.
import type { AppState, Discrepancy, Reprocess } from '../models/types'
import { auditEvent } from './events'
import { nowIso, uid } from './labels'
import { reconcileDiscrepancies } from './rules'

export type NewReprocess = Omit<Reprocess, 'id' | 'date'> & { date?: string }
export type NewManualDiscrepancy = Pick<Discrepancy, 'orderId' | 'lineId' | 'type' | 'notes' | 'authorized' | 'milled'>

const authorizedLabel = (v: boolean | undefined) => (v === undefined ? 'sin indicar' : v ? 'sí' : 'no')

/** Registra un reproceso; sin conexión queda pendiente de sincronizar. */
export function applyReprocess(st: AppState, r: NewReprocess, pending: boolean): AppState {
  return {
    ...st,
    reprocesses: [...st.reprocesses, { ...r, id: uid('RP'), date: r.date ? r.date + 'T12:00:00' : nowIso(), pendingSync: pending || undefined }],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'reproceso',
        title: `Reproceso registrado (${r.qty} u.)`,
        orderId: r.orderId,
        discId: r.discId,
        detail: st.catalogs.reasons.find((x) => x.id === r.reason)?.name,
      }),
    ],
    pendingOps: st.pendingOps + (pending ? 1 : 0),
  }
}

/** Corrige un reproceso conservando en la auditoría el antes y el después. */
export function applyReprocessUpdate(st: AppState, id: string, changes: Partial<Reprocess>, reason: string): AppState {
  const before = st.reprocesses.find((x) => x.id === id)!
  const authorized = changes.millingAuthorized ?? before.millingAuthorized
  return {
    ...st,
    reprocesses: st.reprocesses.map((x) => (x.id === id ? { ...x, ...changes } : x)),
    audit: [
      ...st.audit,
      auditEvent({
        type: 'correccion',
        title: `Reproceso ${id} actualizado`,
        orderId: before.orderId,
        reason,
        before: `${before.qty} u. · ${before.result} · fresado autorizado: ${authorizedLabel(before.millingAuthorized)}`,
        after: `${changes.qty ?? before.qty} u. · ${changes.result ?? before.result} · fresado autorizado: ${authorizedLabel(authorized)}`,
      }),
    ],
  }
}

/** Anula un reproceso (eliminación lógica: el registro se conserva). */
export function applyReprocessVoid(st: AppState, id: string, reason: string): AppState {
  const r = st.reprocesses.find((x) => x.id === id)!
  return {
    ...st,
    reprocesses: st.reprocesses.map((x) => (x.id === id ? { ...x, voided: { at: nowIso(), reason } } : x)),
    audit: [...st.audit, auditEvent({ type: 'eliminacion', title: 'Reproceso anulado', orderId: r.orderId, reason })],
  }
}

export function applyManualDiscrepancy(st: AppState, d: NewManualDiscrepancy): AppState {
  return {
    ...st,
    discrepancies: [...st.discrepancies, { ...d, id: uid('X'), detectedAt: nowIso(), status: 'abierta', auto: false }],
    audit: [...st.audit, auditEvent({ type: 'discrepancia', title: 'Discrepancia manual registrada', orderId: d.orderId, detail: d.notes })],
  }
}

export function applyDiscrepancyResolution(st: AppState, id: string, resolution: string): AppState {
  const d = st.discrepancies.find((x) => x.id === id)!
  return reconcileDiscrepancies(
    {
      ...st,
      discrepancies: st.discrepancies.map((x) => (x.id === id ? { ...x, status: 'resuelta', resolvedAt: nowIso(), resolution } : x)),
      audit: [...st.audit, auditEvent({ type: 'discrepancia', title: 'Discrepancia resuelta manualmente', orderId: d.orderId, reason: resolution })],
    },
    nowIso(),
  )
}
