// ===== Historial diario de producción contra el servidor (puro) =====
// Cada cambio de estado de un procedimiento en un día (zona horaria del laboratorio), con quién lo hizo y el motivo.
// Solo lo ve Camila (P7: Edgar solo ve el tablero). Aquí se clasifica cada cambio y se resume el día.
import { PRODUCTION_STATES, type ProductionStateApi } from './productionBoardApi'

/** Un cambio del historial (`HistoryEntry` del backend). Número, procedimiento y piezas son nulos si ya no existen. */
export interface HistoryEntryApi {
  id: string
  changedAt: string
  orderId: string
  orderNumber: string | null
  procedureId: string
  workType: string | null
  pieces: number | null
  from: ProductionStateApi
  to: ProductionStateApi
  reason: string | null
  changedById: string
  changedByName: string | null
}

export type MoveKind = 'advance' | 'back' | 'reopen'

export const MOVE_KIND_LABEL: Record<MoveKind, string> = { advance: 'Avance', back: 'Retroceso', reopen: 'Reapertura' }

const rank = (s: ProductionStateApi) => PRODUCTION_STATES.indexOf(s)

/** Salir de Entregada es reabrir (solo Camila, con motivo); ir a un estado anterior es retroceder. */
export function moveKind(e: Pick<HistoryEntryApi, 'from' | 'to'>): MoveKind {
  if (e.from === 'DELIVERED') return 'reopen'
  return rank(e.to) < rank(e.from) ? 'back' : 'advance'
}

/** Resumen del día: cambios por tipo y piezas entregadas (la unidad es la pieza fresada, P5). */
export function historySummary(changes: HistoryEntryApi[]) {
  const count = (k: MoveKind) => changes.filter((c) => moveKind(c) === k).length
  const deliveredPieces = changes.filter((c) => c.to === 'DELIVERED').reduce((t, c) => t + (c.pieces ?? 0), 0)
  return { changes: changes.length, advances: count('advance'), backs: count('back'), reopens: count('reopen'), deliveredPieces }
}

/** Parámetros de `GET /api/production/history`: el día siempre; la persona solo si se elige una. */
export const historyParams = ({ date, userId }: { date: string; userId: string }) => (userId ? { date, userId } : { date })
