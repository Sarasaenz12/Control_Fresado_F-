// ===== Historial y auditoría: búsqueda, filtros de eventos y registros, y procedencia de cada registro (puros) =====
import type { AppState, AuditEvent, Filters, MillingRecord } from '../models/types'
import { clientName, clientOf, patientName, procName } from './names'

/** Si el texto buscado aparece en la orden (número, paciente, cliente, procedimientos), el disco o el texto extra. */
export function matchesSearch(s: AppState, q: string, orderId?: string | null, discId?: string, extra = ''): boolean {
  const t = q.trim().toLowerCase()
  if (!t) return true
  const o = orderId ? s.orders.find((x) => x.id === orderId) : undefined
  return [
    orderId ?? '',
    discId ?? '',
    o ? patientName(s, o.patient) : '',
    o ? clientName(s, o.client) : '',
    o ? o.lines.map((l) => procName(s, l.procedure)).join(' ') : '',
    extra,
  ]
    .join(' ')
    .toLowerCase()
    .includes(t)
}

const inPeriod = (day: string, f: Filters) => !(f.from && day < f.from) && !(f.to && day > f.to)

/** Registros de fresado por periodo (fecha de fresado o de registro), disco, procedimiento y texto; los más recientes primero. */
export function filterHistoryRecords(s: AppState, p: { q: string; f: Filters; showVoided: boolean }): MillingRecord[] {
  const { q, f } = p
  return s.records
    .filter((r) => {
      if (!p.showVoided && r.voided) return false
      const d = s.discs.find((x) => x.id === r.discId)
      if (!inPeriod((r.milledAt ?? r.registeredAt).slice(0, 10), f)) return false
      if (f.material && d?.material !== f.material) return false
      if (f.area && d?.area !== f.area) return false
      if (f.procedure && r.procedure !== f.procedure) return false
      return matchesSearch(s, q, r.orderId, r.discId, procName(s, r.procedure) + ' ' + (r.notes ?? ''))
    })
    .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
}

/** Eventos por tipo, periodo, orden (área, procedimiento, material) y texto; el más reciente primero. */
export function filterHistoryEvents(s: AppState, p: { q: string; f: Filters; type: string }): AuditEvent[] {
  const { q, f } = p
  return s.audit
    .filter((e) => {
      if (p.type && e.type !== p.type) return false
      if (!inPeriod(e.at.slice(0, 10), f)) return false
      if (f.procedure || f.material || f.area) {
        const o = e.orderId ? s.orders.find((x) => x.id === e.orderId) : undefined
        if (!o) return false
        if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
        if (f.material && !o.lines.some((l) => l.material === f.material)) return false
        if (f.area && clientOf(s, o.client)?.area !== f.area) return false
      }
      return matchesSearch(s, q, e.orderId, e.discId, e.title + ' ' + (e.detail ?? ''))
    })
    .reverse()
}

/** Procedencia visible de un registro: anulado, importado (con su fuente) o del aplicativo. */
export function recordSource(r: MillingRecord): { tone: 'mute' | 'info' | 'brand'; label: string } {
  if (r.voided) return { tone: 'mute', label: 'Anulado' }
  if (r.source === 'historico') return { tone: 'info', label: r.historicSource?.split('·')[0] ?? 'Importado' }
  return { tone: 'brand', label: 'Aplicativo' }
}
