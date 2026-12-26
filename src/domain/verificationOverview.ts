// ===== Bandejas de discrepancias y reprocesos de todas las órdenes: indicadores y filtros (puro) =====
// El servidor decide qué es una discrepancia y qué cuenta; aquí solo se resume y se filtra lo que devolvió.

import { localDay } from './labels'

const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0)
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
const matches = (q: string, ...fields: string[]) => !norm(q) || fields.some((f) => norm(f).includes(norm(q)))

interface DiscrepancyLike {
  orderNumber: string
  client: string
  difference: number
  discrepancy: 'SHORTAGE' | 'EXCESS'
}

export function discrepancyKpis(items: DiscrepancyLike[]) {
  return {
    total: items.length,
    missing: sum(items.filter((d) => d.difference < 0).map((d) => -d.difference)),
    extra: sum(items.filter((d) => d.difference > 0).map((d) => d.difference)),
  }
}

export interface DiscrepancyFilter {
  /** Vacío = las dos. */
  kind: '' | 'SHORTAGE' | 'EXCESS'
  /** Número de orden o cliente. */
  q: string
}

export const filterDiscrepancies = <D extends DiscrepancyLike>(items: D[], f: DiscrepancyFilter) =>
  items.filter((d) => (!f.kind || d.discrepancy === f.kind) && matches(f.q, d.orderNumber, d.client))

interface ReprocessLike {
  orderNumber: string
  client: string
  reason: string
  pieces: number
  revertedAt: string | null
}

export function reprocessKpis(items: ReprocessLike[]) {
  const active = items.filter((r) => r.revertedAt === null)
  return { active: active.length, pieces: sum(active.map((r) => r.pieces)), reverted: items.length - active.length }
}

export interface ReprocessFilter {
  state: 'active' | 'reverted' | 'all'
  /** Número de orden, cliente o motivo. */
  q: string
}

export const filterReprocesses = <R extends ReprocessLike>(items: R[], f: ReprocessFilter) =>
  items.filter((r) => (f.state === 'all' || (f.state === 'active') === (r.revertedAt === null)) && matches(f.q, r.orderNumber, r.client, r.reason))

// ---------- Reprocesos por periodo y sus estadísticas ----------

/** Los registrados desde un día (`AAAA-MM-DD`, en la hora de este equipo); vacío = todos. */
export const reprocessesSince = <R extends { createdAt: string }>(items: R[], from: string) =>
  from ? items.filter((r) => localDay(new Date(r.createdAt)) >= from) : items

export const REPROCESS_GROUPS = [
  { value: 'reason', label: 'Motivo' },
  { value: 'workType', label: 'Trabajo' },
  { value: 'disc', label: 'Disco' },
  { value: 'month', label: 'Mes' },
] as const
export type ReprocessGroup = (typeof REPROCESS_GROUPS)[number]['value']

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

interface GroupedReprocess {
  reason: string
  workType: string
  discId: string
  pieces: number
  createdAt: string
  revertedAt: string | null
}

/**
 * Piezas rehechas (solo reprocesos vigentes) por motivo, trabajo, disco o mes. El motivo se escribe a mano: se junta sin
 * distinguir mayúsculas ni tildes. De más a menos piezas; los meses, en orden.
 */
export function reprocessGroups(items: GroupedReprocess[], by: ReprocessGroup, discName: (id: string) => string) {
  const point = (r: GroupedReprocess) => {
    if (by === 'disc') return { key: r.discId, label: discName(r.discId) }
    if (by === 'month') {
      const key = localDay(new Date(r.createdAt)).slice(0, 7)
      return { key, label: `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}` }
    }
    return { key: norm(r[by]), label: r[by] }
  }
  const groups = new Map<string, { key: string; label: string; value: number }>()
  for (const r of items) {
    if (r.revertedAt !== null) continue
    const p = point(r)
    const g = groups.get(p.key) ?? { ...p, value: 0 }
    g.value += r.pieces
    groups.set(p.key, g)
  }
  return [...groups.values()].sort((a, b) => (by === 'month' ? a.key.localeCompare(b.key) : b.value - a.value))
}
