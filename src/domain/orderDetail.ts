// ===== Ficha de la orden: conteos de pestañas, lotes de verificación, discos por procedimiento y listas (puros) =====
import type { AppState, MillingRecord, Order, Reprocess, VerificationStatus } from '../models/types'
import type { Tone } from './labels'
import { isMillable, lineStatus } from './rules'

/** Cuántos elementos tiene cada pestaña de la orden. */
export function orderTabCounts(s: AppState, o: Order) {
  return {
    lines: o.lines.length,
    records: s.records.filter((r) => r.orderId === o.id && !r.voided).length,
    documents: o.documents.length,
    openDiscrepancies: s.discrepancies.filter((d) => d.orderId === o.id && d.status === 'abierta').length,
    reprocesses: s.reprocesses.filter((r) => r.orderId === o.id).length,
  }
}

/** Queda algún procedimiento fresable sin verificar. */
export const canVerifyOrder = (s: AppState, o: Order) => o.lines.some((l) => isMillable(s, l) && lineStatus(s, l) !== 'verificado')

/** Color de la barra de progreso según el estado de verificación. */
export const progressTone = (st: VerificationStatus): 'bad' | 'ok' | 'brand' => (st === 'discrepancias' ? 'bad' : st === 'completa' ? 'ok' : 'brand')

/** Unidades por disco, en el orden en que aparecen los registros. */
export function discTotals(recs: MillingRecord[]): [string, number][] {
  const totals = new Map<string, number>()
  for (const r of recs) totals.set(r.discId, (totals.get(r.discId) ?? 0) + r.qty)
  return [...totals]
}

/** Fresados de la orden agrupados por lote de verificación (un registro sin lote es su propio grupo); el más reciente primero. */
export function recordBatches(s: AppState, orderId: string): [string, MillingRecord[]][] {
  const recs = s.records.filter((r) => r.orderId === orderId).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
  const groups = new Map<string, MillingRecord[]>()
  for (const r of recs) {
    const key = r.batch ?? r.id
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups]
}

/** Unidades vigentes (sin anulados) de un lote. */
export const batchUnits = (rs: MillingRecord[]) => rs.filter((r) => !r.voided).reduce((a, r) => a + r.qty, 0)

/** Discrepancias de la orden, la más reciente primero. */
export const orderDiscrepancies = (s: AppState, orderId: string) =>
  s.discrepancies.filter((d) => d.orderId === orderId).sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))

/** Reprocesos de la orden. */
export const orderReprocesses = (s: AppState, orderId: string) => s.reprocesses.filter((r) => r.orderId === orderId)

/** Eventos del historial de la orden, el más reciente primero. */
export const orderHistory = (s: AppState, orderId: string) =>
  s.audit
    .filter((e) => e.orderId === orderId)
    .slice()
    .reverse()

/** Unidades que acepta el cliente en una cotización: entre 1 y las solicitadas. */
export const clampQuoteQty = (v: number, requested: number) => Math.max(1, Math.min(requested, Number.isFinite(v) ? v : 1))

/** Texto y tono del resultado de un reproceso. */
export const REPROCESS_RESULT: Record<Reprocess['result'], { label: string; tone: Tone }> = {
  valido: { label: 'Válido', tone: 'ok' },
  no_valido: { label: 'No válido', tone: 'bad' },
  pendiente: { label: 'Pendiente', tone: 'warn' },
}
