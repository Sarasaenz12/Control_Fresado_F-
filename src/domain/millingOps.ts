// ===== Operaciones de fresados y verificación: funciones puras «estado → estado» =====
// Igual que `inventoryOps`: reciben el estado y devuelven el nuevo; el almacén (`store/`) solo las aplica.
import type { AppState, Disc, MillingRecord } from '../models/types'
import { auditEvent } from './events'
import { discLabelById } from './inventory'
import { fdate, nowIso, uid } from './labels'
import { reconcileDiscrepancies } from './rules'

export interface VerificationInput {
  orderId: string
  lineId: string
  entries: { discId: string; qty: number }[]
  notes?: string
  milledAt?: string
}

/** Registra los fresados verificados (uno por disco con cantidad) y recalcula las discrepancias. `pending`: se guardó sin conexión. */
export function applyVerification(st: AppState, p: VerificationInput, pending: boolean): AppState {
  const now = nowIso()
  const batch = uid('B')
  const o = st.orders.find((x) => x.id === p.orderId)!
  const l = o.lines.find((x) => x.id === p.lineId)!
  const recs: MillingRecord[] = p.entries
    .filter((e) => e.qty > 0)
    .map((e) => ({
      id: uid('R'),
      orderId: o.id,
      lineId: l.id,
      procedure: l.procedure,
      discId: e.discId,
      qty: e.qty,
      registeredAt: now,
      milledAt: p.milledAt || undefined,
      notes: p.notes,
      source: 'app',
      batch,
      pendingSync: pending || undefined,
    }))
  const total = recs.reduce((a, r) => a + r.qty, 0)
  const procName = st.catalogs.procedures.find((x) => x.id === l.procedure)?.name
  const next: AppState = {
    ...st,
    records: [...st.records, ...recs],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'verificacion',
        title: `Verificación: ${total} × ${procName}`,
        detail: recs.map((r) => `${discLabelById(st, r.discId)}: ${r.qty}`).join(' · ') + (pending ? ' · guardado sin conexión' : ''),
        orderId: o.id,
        discId: recs[0]?.discId,
      }),
    ],
    pendingOps: st.pendingOps + (pending ? 1 : 0),
  }
  return reconcileDiscrepancies(next, now)
}

export type NewDisc = Omit<Disc, 'createdAt' | 'status' | 'origin'> & Partial<Pick<Disc, 'status' | 'origin'>>

/** Disco creado durante una verificación o registrado como histórico: no incrementa el inventario disponible. */
export function applyDiscCreation(st: AppState, d: NewDisc): { state: AppState; discId: string } {
  // El número visible se conserva; el identificador interno no puede contener «#» (se usa en las rutas)
  const disc: Disc = { status: 'en_uso', origin: 'manual', number: d.id, ...d, id: d.id.startsWith('#') ? `D-${d.id.slice(1)}` : d.id, createdAt: nowIso() }
  const state: AppState = {
    ...st,
    discs: [...st.discs, disc],
    movements: [
      ...st.movements,
      {
        id: uid('M'),
        at: nowIso(),
        date: (disc.deliveredAt ?? nowIso()).slice(0, 10),
        type: 'importacion' as const,
        discIds: [disc.id],
        reference: disc.reference,
        qty: 1,
        by: st.settings.profile.name,
        fromStatus: null,
        toStatus: disc.status,
        number: disc.number,
        recipient: disc.deliveredTo,
        area: disc.area,
        notes: 'Disco registrado sin ingreso documentado (no suma al inventario disponible).',
      },
    ],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'disco',
        title: `Disco ${disc.number ?? 'sin número'} creado`,
        detail: 'Sin ingreso documentado: no suma existencias',
        discId: disc.id,
      }),
    ],
  }
  return { state, discId: disc.id }
}

/** Edita un disco; la auditoría guarda el motivo y el antes/después. */
export function applyDiscEdit(st: AppState, d: Disc, reason: string): AppState {
  const before = st.discs.find((x) => x.id === d.id)
  return {
    ...st,
    discs: st.discs.map((x) => (x.id === d.id ? d : x)),
    audit: [
      ...st.audit,
      auditEvent({
        type: 'correccion',
        title: `Disco ${d.number ?? 'sin número'} editado`,
        discId: d.id,
        reason,
        before: JSON.stringify(before),
        after: JSON.stringify(d),
      }),
    ],
  }
}

/** Corrige un registro de fresado (con motivo e historial) y recalcula las discrepancias. */
export function applyRecordCorrection(
  st: AppState,
  id: string,
  changes: Partial<Pick<MillingRecord, 'qty' | 'discId' | 'milledAt' | 'notes'>>,
  reason: string,
): AppState {
  const now = nowIso()
  const r = st.records.find((x) => x.id === id)!
  const describe = (x: Partial<MillingRecord>) => `Disco ${discLabelById(st, x.discId)} · ${x.qty} u. · fresado ${x.milledAt ? fdate(x.milledAt) : 'sin fecha'}`
  const next = { ...r, ...changes }
  return reconcileDiscrepancies(
    {
      ...st,
      records: st.records.map((x) => (x.id === id ? next : x)),
      audit: [
        ...st.audit,
        auditEvent({
          type: 'correccion',
          title: `Registro de fresado corregido`,
          orderId: r.orderId ?? undefined,
          discId: next.discId,
          reason,
          before: describe(r),
          after: describe(next),
        }),
      ],
    },
    now,
  )
}

/** Anula un registro (eliminación lógica: se conserva, marcado) y recalcula las discrepancias. */
export function applyRecordVoid(st: AppState, id: string, reason: string): AppState {
  const now = nowIso()
  const r = st.records.find((x) => x.id === id)!
  return reconcileDiscrepancies(
    {
      ...st,
      records: st.records.map((x) => (x.id === id ? { ...x, voided: { at: now, reason } } : x)),
      audit: [
        ...st.audit,
        auditEvent({
          type: 'eliminacion',
          title: `Registro anulado (eliminación lógica)`,
          orderId: r.orderId ?? undefined,
          discId: r.discId,
          reason,
          before: `${discLabelById(st, r.discId)} · ${r.qty} u.`,
        }),
      ],
    },
    now,
  )
}
