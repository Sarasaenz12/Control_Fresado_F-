// ===== Tablero de producción contra el servidor (puro) =====
// Una tarjeta por procedimiento, en columnas Recibida → En producción → Lista → Entregada. El servidor ya las entrega
// agrupadas y ordenadas (Prime primero, luego la más antigua): aquí solo se filtra, se cuenta y se decide el siguiente
// paso. Lo pendiente de cotización se ve pero no se mueve (P9a); el rechazado ni llega. El servidor es la autoridad.
import type { OrderAreaApi, OrderPriorityApi } from './orderListApi'

export const PRODUCTION_STATES = ['RECEIVED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] as const
export type ProductionStateApi = (typeof PRODUCTION_STATES)[number]

export const STATE_LABEL: Record<ProductionStateApi, string> = {
  RECEIVED: 'Recibida',
  IN_PRODUCTION: 'En producción',
  READY: 'Lista',
  DELIVERED: 'Entregada',
}

/** Tarjeta del tablero (`BoardCard` del backend). */
export interface BoardCardApi {
  orderId: string
  orderNumber: string
  client: string
  area: OrderAreaApi
  priority: OrderPriorityApi
  receivedAt: string
  procedureId: string
  workType: string
  pieces: number
  authorization: 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED'
  /** Pendiente de cotización: se ve en el tablero pero no se mueve. */
  blocked: boolean
}

export type BoardApi = Record<ProductionStateApi, BoardCardApi[]>

// Botón de avance de cada columna; Entregada es el final.
const ADVANCE: Partial<Record<ProductionStateApi, { to: ProductionStateApi; label: string }>> = {
  RECEIVED: { to: 'IN_PRODUCTION', label: 'Pasar a En producción' },
  IN_PRODUCTION: { to: 'READY', label: 'Marcar Lista' },
  READY: { to: 'DELIVERED', label: 'Entregar' },
}

/** El siguiente paso de una tarjeta, o `null` si no avanza (ya entregada o bloqueada por cotización). */
export function nextMove(state: ProductionStateApi, card: Pick<BoardCardApi, 'blocked'>) {
  return card.blocked ? null : (ADVANCE[state] ?? null)
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

export interface BoardFilter {
  q: string
  area: OrderAreaApi | ''
}

/** Filtra cada columna por texto (orden, cliente, procedimiento) y área, sin cambiar el orden del servidor. */
export function filterBoard(board: BoardApi, f: BoardFilter): BoardApi {
  const q = norm(f.q)
  const keep = (c: BoardCardApi) => (!f.area || c.area === f.area) && (!q || [c.orderNumber, c.client, c.workType].some((x) => norm(x).includes(q)))
  return Object.fromEntries(PRODUCTION_STATES.map((s) => [s, board[s].filter(keep)])) as BoardApi
}

/** Tarjetas y piezas de cada columna (la unidad es la pieza fresada, P5). */
export function boardTotals(board: BoardApi): Record<ProductionStateApi, { cards: number; pieces: number }> {
  return Object.fromEntries(PRODUCTION_STATES.map((s) => [s, { cards: board[s].length, pieces: board[s].reduce((t, c) => t + c.pieces, 0) }])) as Record<
    ProductionStateApi,
    { cards: number; pieces: number }
  >
}
