// ===== Pantalla de discrepancias: filtros, conteos, orden y procedimiento, e historial (puros) =====
import type { AppState, Discrepancy } from '../models/types'
import { patientName } from './names'

export type DiscrepancyStatusFilter = 'abierta' | 'resuelta' | 'todas'

/** Discrepancias por estado, tipo y texto (orden o paciente), las más recientes primero. */
export function filterDiscrepancies(s: AppState, f: { status: DiscrepancyStatusFilter; type: string; q: string }): Discrepancy[] {
  const q = f.q.toLowerCase()
  return s.discrepancies
    .filter((d) => {
      if (f.status !== 'todas' && d.status !== f.status) return false
      if (f.type && d.type !== f.type) return false
      if (q) {
        const o = s.orders.find((x) => x.id === d.orderId)
        if (!(d.orderId + ' ' + (o ? patientName(s, o.patient) : '')).toLowerCase().includes(q)) return false
      }
      return true
    })
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
}

/** Indicadores: abiertas, faltantes abiertas, otras abiertas (excedentes o información) y resueltas. */
export function discrepancyCounts(s: AppState) {
  const open = s.discrepancies.filter((d) => d.status === 'abierta')
  const missing = open.filter((d) => d.type === 'faltante').length
  return { open: open.length, missing, other: open.length - missing, resolved: s.discrepancies.length - open.length }
}

/** Orden y procedimiento a los que pertenece la discrepancia (si existen). */
export function discrepancyLine(s: AppState, d: Discrepancy) {
  const o = s.orders.find((x) => x.id === d.orderId)
  return { o, l: o?.lines.find((x) => x.id === d.lineId) }
}

/** Vista inicial al abrir una discrepancia concreta: si ya está resuelta, «todas» para que aparezca en la lista. */
export const focusStatus = (s: AppState, id?: string): DiscrepancyStatusFilter =>
  s.discrepancies.find((x) => x.id === id)?.status === 'resuelta' ? 'todas' : 'abierta'

const EVENT_TYPES = new Set(['verificacion', 'discrepancia', 'correccion', 'eliminacion', 'reproceso'])

/** Últimos 8 cambios de verificación de la orden, el más reciente primero. */
export const discrepancyEvents = (s: AppState, orderId: string) =>
  s.audit
    .filter((e) => e.orderId === orderId && EVENT_TYPES.has(e.type))
    .slice(-8)
    .reverse()
