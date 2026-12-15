// ===== Operaciones puras de importación histórica, reconexión y conflictos (estado → estado) =====
// Sin React ni servicios: el store solo las aplica y se encarga de las esperas y los avisos.
import type { AppState, Conflict, Disc, ImportBatch, MillingRecord } from '../models/types'
import { auditEvent } from './events'
import { nowIso, uid } from './labels'
import { reconcileDiscrepancies } from './rules'

/** Importación histórica: agrega registros y lote; no duplica discos con id ya existente. */
export function applyHistoricImport(st: AppState, records: MillingRecord[], batch: ImportBatch, newDiscs: Disc[]): AppState {
  return {
    ...st,
    records: [...st.records, ...records],
    discs: [...st.discs, ...newDiscs.filter((d) => !st.discs.some((x) => x.id === d.id))],
    imports: [batch, ...st.imports],
    audit: [
      ...st.audit,
      auditEvent({ type: 'importacion', title: `Importación histórica: ${batch.imported} registros`, detail: `${batch.source} · ${batch.fileName}` }),
    ],
  }
}

/** Conflicto simulado al reconectar (solo si la demo lo pide y hay registros sin sincronizar). */
export function detectReconnectConflict(st: AppState, now: string): Conflict | null {
  const pending = st.records.filter((r) => r.pendingSync)
  if (!st.settings.demo.conflictOnReconnect || !pending.length) return null
  const r = pending[0]
  const o = st.orders.find((x) => x.id === r.orderId)
  const l = o?.lines.find((x) => x.id === r.lineId)
  if (!o || !l) return null
  return {
    id: uid('CF'),
    orderId: o.id,
    field: `Procedimiento ${l.id}: cantidad autorizada`,
    local: `${l.authorized} autorizadas (dato del dispositivo, usado al verificar)`,
    remote: `${Math.max(l.authorized - 1, 0)} autorizadas (Google Sheets cambió mientras estabas sin conexión)`,
    createdAt: now,
    status: 'abierto',
  }
}

/** Reconexión idempotente: marca como sincronizado por id (nunca duplica) y registra el conflicto si lo hay. */
export function applyReconnection(st: AppState, conflict: Conflict | null): AppState {
  const n = st.records.filter((r) => r.pendingSync).length + st.reprocesses.filter((r) => r.pendingSync).length
  return {
    ...st,
    records: st.records.map((r) => (r.pendingSync ? { ...r, pendingSync: undefined } : r)),
    reprocesses: st.reprocesses.map((r) => (r.pendingSync ? { ...r, pendingSync: undefined } : r)),
    pendingOps: 0,
    conflicts: conflict ? [conflict, ...st.conflicts] : st.conflicts,
    audit: n ? [...st.audit, auditEvent({ type: 'sincronizacion', title: `Cambios sin conexión sincronizados (${n})`, detail: 'Sin duplicados' })] : st.audit,
  }
}

/** Resuelve un conflicto: «remoto» aplica el valor de Sheets (una autorizada menos); «local» conserva el del dispositivo. */
export function applyConflictResolution(st: AppState, id: string, choice: 'local' | 'remoto'): AppState {
  const c = st.conflicts.find((x) => x.id === id)!
  let orders = st.orders
  if (choice === 'remoto') {
    const lineId = c.field.match(/Procedimiento (\S+):/)?.[1]
    orders = orders.map((o) =>
      o.id !== c.orderId ? o : { ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, authorized: Math.max(l.authorized - 1, 0) } : l)) },
    )
  }
  return reconcileDiscrepancies(
    {
      ...st,
      orders,
      conflicts: st.conflicts.map((x) => (x.id === id ? { ...x, status: 'resuelto' as const, choice } : x)),
      audit: [
        ...st.audit,
        auditEvent({
          type: 'conflicto',
          title: `Conflicto resuelto: se conservó la versión ${choice === 'local' ? 'local' : 'remota'}`,
          orderId: c.orderId,
          before: c.local,
          after: c.remote,
        }),
      ],
    },
    nowIso(),
  )
}
