// ===== Discos leídos del servidor: lista y ficha (puro) =====
// La lista muestra los discos ya identificados (con número o código histórico): los disponibles sin número se manejan
// como cantidades por referencia en Inventario. La ficha cuenta solo lo vigente: lo revertido se ve, pero no suma.

type Status = 'AVAILABLE' | 'IN_USE' | 'RETIRED' | 'DELETED'

export const DISC_STATUS_API_LABEL: Record<Status, string> = {
  AVAILABLE: 'Disponible',
  IN_USE: 'En uso',
  RETIRED: 'Retirado',
  DELETED: 'Eliminado',
}

export const DISC_STATUS_API_TONE = { AVAILABLE: 'ok', IN_USE: 'info', RETIRED: 'mute', DELETED: 'bad' } as const

interface DiscLike {
  number: string | null
  status: Status
  historicalCode: string | null
  reference: string
}

export const discTitle = (d: Pick<DiscLike, 'number' | 'historicalCode'>) => d.number ?? d.historicalCode ?? 'Sin número'

const identified = (d: DiscLike) => d.number !== null || d.historicalCode !== null
const norm = (s: string) => s.toLowerCase().trim()

export type DiscListStatus = 'ALL' | 'IN_USE' | 'AVAILABLE' | 'RETIRED'

export function filterDiscList<D extends DiscLike>(discs: D[], f: { status: DiscListStatus; q: string }) {
  const q = norm(f.q)
  return discs
    .filter(identified)
    .filter((d) => f.status === 'ALL' || d.status === f.status)
    .filter((d) => !q || [d.number, d.historicalCode, d.reference].some((x) => x !== null && norm(x).includes(q)))
    .sort((a, b) => discTitle(a).localeCompare(discTitle(b), 'es', { numeric: true }))
}

export function discListCounts(discs: DiscLike[]): Record<DiscListStatus, number> {
  const ids = discs.filter(identified)
  const count = (s: Status) => ids.filter((d) => d.status === s).length
  return { ALL: ids.length, IN_USE: count('IN_USE'), AVAILABLE: count('AVAILABLE'), RETIRED: count('RETIRED') }
}

interface MillingRow {
  orderId: string
  pieces: number
  revertedAt: string | null
}

/** Indicadores de la ficha: fresados y piezas válidas vigentes, órdenes distintas y piezas rehechas vigentes. */
export function discMillingStats(m: { verifications: MillingRow[]; reprocesses: MillingRow[] }) {
  const active = <R extends MillingRow>(rows: R[]) => rows.filter((r) => r.revertedAt === null)
  const v = active(m.verifications)
  const sum = (rows: MillingRow[]) => rows.reduce((t, r) => t + r.pieces, 0)
  return { jobs: v.length, pieces: sum(v), orders: new Set(v.map((r) => r.orderId)).size, remade: sum(active(m.reprocesses)) }
}

// ---------- Periodos de uso (P4: un disco reutilizable puede tener varios ciclos) ----------

/** Día local (`AAAA-MM-DD`) de un instante del servidor; un día que ya viene así se deja igual. */
function localDay(iso: string) {
  if (iso.length === 10) return iso
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const daysBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000))

export interface UsePeriod<U> {
  use: U
  /** Número del uso contado desde el primero (1 = la primera entrega). */
  cycle: number
  /** Días desde la entrega hasta la devolución, o hasta hoy si sigue en uso (como el reporte de tiempos de uso). */
  days: number
  ongoing: boolean
}

/** Los usos llegan del más reciente al más antiguo: se numeran desde el primero y se suman sus días. */
export function periodsOfUse<U extends { deliveredAt: string; endedOn: string | null }>(uses: U[], today: string) {
  const periods: UsePeriod<U>[] = uses.map((use, i) => ({
    use,
    cycle: uses.length - i,
    days: daysBetween(localDay(use.deliveredAt), use.endedOn ?? today),
    ongoing: use.endedOn === null,
  }))
  return { periods, totalDays: periods.reduce((a, p) => a + p.days, 0) }
}

/** `8 días`, `el mismo día`; si sigue en uso, `lleva 6 días` o `desde hoy`. */
export function periodDuration(days: number, ongoing: boolean) {
  if (days === 0) return ongoing ? 'desde hoy' : 'el mismo día'
  const n = `${days} ${days === 1 ? 'día' : 'días'}`
  return ongoing ? `lleva ${n}` : n
}
