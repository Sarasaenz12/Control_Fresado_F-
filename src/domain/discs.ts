// ===== Lista y ficha de discos: estadísticas, filtros, historial y relaciones (puros) =====
import type { AppState, DiscStatus, Filters, MillingRecord, Reprocess } from '../models/types'
import { PENDING_NUMBER, referenceFull } from './inventory'

const name = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name ?? '—'

export interface DiscStats {
  recs: MillingRecord[]
  reps: Reprocess[]
  units: number
  jobs: number
  last?: string
}

/** Trabajos (fresados y reprocesos, sin anulados) y unidades de un disco, con la fecha del último. */
export function discStats(s: AppState, id: string): DiscStats {
  const recs = s.records.filter((r) => r.discId === id && !r.voided)
  const reps = s.reprocesses.filter((r) => r.discId === id && !r.voided)
  const units = recs.reduce((a, r) => a + r.qty, 0) + reps.reduce((a, r) => a + r.qty, 0)
  const jobs = recs.length + reps.length
  const last = [...recs.map((r) => r.milledAt ?? r.registeredAt), ...reps.map((r) => r.date)].sort((a, b) => a.localeCompare(b)).pop()
  return { recs, reps, units, jobs, last }
}

/** Texto de búsqueda normalizado: minúsculas, «98x18» = «98×18» y sin «#» inicial. */
export const normalizeQuery = (q: string) =>
  q
    .trim()
    .toLowerCase()
    .replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
    .replace(/^#/, '')

/** Discos ya entregados (los disponibles se gestionan por cantidad) que cumplen búsqueda, estado y características; el más reciente primero. */
export function filterDiscRows(s: AppState, p: { q: string; f: Filters; st: 'todos' | DiscStatus }) {
  const t = normalizeQuery(p.q)
  const { f } = p
  return s.discs
    .filter((d) => d.status !== 'disponible')
    .filter((d) => {
      const hay = [
        (d.number ?? PENDING_NUMBER).replace(/^#/, ''),
        d.reference ? referenceFull(s, d.reference) : '',
        name(s.catalogs.materials, d.material),
        name(s.catalogs.brands, d.brand),
        name(s.catalogs.colors, d.color),
        d.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
      if (t && !hay.includes(t)) return false
      if (p.st !== 'todos' && d.status !== p.st) return false
      return (
        (!f.material || d.material === f.material) &&
        (!f.brand || d.brand === f.brand) &&
        (!f.color || d.color === f.color) &&
        (!f.thickness || d.thickness === f.thickness) &&
        (!f.area || d.area === f.area) &&
        (!f.dtype || d.type === f.dtype)
      )
    })
    .map((d) => ({ d, ...discStats(s, d.id) }))
    .sort((a, b) => (b.last ?? b.d.deliveredAt ?? b.d.receivedAt ?? '').localeCompare(a.last ?? a.d.deliveredAt ?? a.d.receivedAt ?? ''))
}

export interface HistoryEntry {
  kind: 'fresado' | 'reproceso'
  id: string
  date: string
  reg: string
  milled?: string
  orderId: string | null
  proc: string
  qty: number
  rec: MillingRecord | null
  note?: string
}

/** Historial completo de trabajos del disco (fresados y reprocesos), del más reciente al más antiguo. */
export function discHistory(s: AppState, st: Pick<DiscStats, 'recs' | 'reps'>): HistoryEntry[] {
  return [
    ...st.recs.map((r): HistoryEntry => ({
      kind: 'fresado',
      id: r.id,
      date: r.milledAt ?? r.registeredAt,
      reg: r.registeredAt,
      milled: r.milledAt,
      orderId: r.orderId,
      proc: r.procedure,
      qty: r.qty,
      rec: r,
      note: r.source === 'historico' ? 'Histórico importado · ' + (r.historicSource ?? '') : r.notes,
    })),
    ...st.reps.map((r): HistoryEntry => ({
      kind: 'reproceso',
      id: r.id,
      date: r.date,
      reg: r.date,
      milled: r.date.slice(0, 10),
      orderId: r.orderId,
      proc: s.orders.find((o) => o.id === r.orderId)?.lines.find((l) => l.id === r.lineId)?.procedure ?? '',
      qty: r.qty,
      rec: null,
      note: 'Reproceso · ' + name(s.catalogs.reasons, r.reason),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))
}

/** Órdenes, pacientes y clientes (sin repetir) donde se usó el disco. */
export function discRelations(s: AppState, st: Pick<DiscStats, 'recs'>) {
  const orders = [...new Set(st.recs.map((r) => r.orderId).filter(Boolean) as string[])]
  const found = orders.map((o) => s.orders.find((x) => x.id === o)!)
  return { orders, patients: [...new Set(found.map((o) => o.patient))], clients: [...new Set(found.map((o) => o.client))] }
}

/** Fila de la lista de discos: el disco con sus estadísticas. */
export type DiscRow = ReturnType<typeof filterDiscRows>[number]
