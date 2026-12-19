// ===== Bandejas de discrepancias y reprocesos de todas las órdenes: indicadores y filtros (puro) =====
// El servidor decide qué es una discrepancia y qué cuenta; aquí solo se resume y se filtra lo que devolvió.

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
