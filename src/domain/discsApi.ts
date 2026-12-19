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
