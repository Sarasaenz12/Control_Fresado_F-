// ===== Tablero de producción contra el servidor (puro) =====
// Una tarjeta por procedimiento, en columnas Recibida → En producción → Lista → Entregada. El servidor ya las entrega
// agrupadas y ordenadas (Prime primero, luego la más antigua): aquí solo se filtra, se cuenta y se decide el siguiente
// paso según el rol. Lo pendiente de cotización se ve pero no se mueve (P9a); el rechazado ni llega. El servidor es la
// autoridad.
import type { OrderAreaApi, OrderPriorityApi } from './orderListApi'
import type { RoleApi } from './usersApi'

export const PRODUCTION_STATES = ['RECEIVED', 'IN_PRODUCTION', 'READY', 'DELIVERED'] as const
export type ProductionStateApi = (typeof PRODUCTION_STATES)[number]

export const STATE_LABEL: Record<ProductionStateApi, string> = {
  RECEIVED: 'Recibida',
  IN_PRODUCTION: 'En producción',
  READY: 'Lista',
  DELIVERED: 'Entregada',
}

export interface TechnicianApi {
  id: string
  name: string
}

/** Tarjeta del tablero (`BoardCard` del backend). */
export interface BoardCardApi {
  orderId: string
  orderNumber: string
  client: string
  area: OrderAreaApi
  priority: OrderPriorityApi
  receivedAt: string
  /** Fecha comprometida de la orden, `AAAA-MM-DD` (la calcula el servidor). */
  dueDate: string
  procedureId: string
  workType: string
  pieces: number
  teeth: string | null
  color: string | null
  /** Qué cambiaron en la orden desde que se está haciendo («color: A1 → A2»); null = nada. */
  changed: string | null
  authorization: 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED'
  /** Pendiente de cotización: se ve en el tablero pero no se mueve. */
  blocked: boolean
  /** Qué le falta a la orden («Falta información»); null = nada. Solo avisa: la tarjeta se mueve igual. */
  missingInfo: string | null
  /** Técnico que hace la orden; nulo = sin asignar. */
  technician: TechnicianApi | null
}

export type BoardApi = Record<ProductionStateApi, BoardCardApi[]>

export type { RoleApi }

export interface MoveOption {
  to: ProductionStateApi
  label: string
  /** `advance` = botón principal; `back` = regresar un paso; `reopen` = reabrir una Entregada (pide motivo). */
  kind: 'advance' | 'back' | 'reopen'
}

// Pasos de cada columna (P6): se avanza de a uno y se regresa de a uno entre Recibida, En producción y Lista.
const ADVANCE: Partial<Record<ProductionStateApi, MoveOption>> = {
  RECEIVED: { to: 'IN_PRODUCTION', label: 'Pasar a En producción', kind: 'advance' },
  IN_PRODUCTION: { to: 'READY', label: 'Marcar Lista', kind: 'advance' },
  READY: { to: 'DELIVERED', label: 'Entregar', kind: 'advance' },
}
const BACK: Partial<Record<ProductionStateApi, MoveOption>> = {
  IN_PRODUCTION: { to: 'RECEIVED', label: 'Regresar a Recibida', kind: 'back' },
  READY: { to: 'IN_PRODUCTION', label: 'Regresar a En producción', kind: 'back' },
}
// Entregada es final para Edgar; solo Camila la reabre (vuelve a Lista) y con motivo.
const REOPEN: MoveOption = { to: 'READY', label: 'Reabrir', kind: 'reopen' }

/**
 * Qué movimientos ofrece una tarjeta según su estado y el rol (las mismas reglas que valida el servidor).
 * Lo pendiente de cotización no se mueve para nadie (P9a).
 */
export function moveOptions(state: ProductionStateApi, card: Pick<BoardCardApi, 'blocked'>, role: RoleApi): MoveOption[] {
  if (card.blocked) return []
  if (state === 'DELIVERED') return role === 'ADMIN' ? [REOPEN] : []
  return [ADVANCE[state], BACK[state]].filter((m): m is MoveOption => m !== undefined)
}

/** Motivo de reapertura: de 3 a 200 caracteres con los espacios colapsados, como en el servidor. */
/** Atrasada: la fecha comprometida ya pasó y el procedimiento no se ha entregado. */
export const isLate = (state: ProductionStateApi, card: Pick<BoardCardApi, 'dueDate'>, today: string) => state !== 'DELIVERED' && card.dueDate < today

export interface LateOrder {
  orderId: string
  orderNumber: string
  client: string
  dueDate: string
  /** Procedimientos de la orden que siguen sin entregar con el compromiso vencido. */
  procedures: number
}

/** Órdenes atrasadas para el Inicio: una por orden, la de compromiso más viejo primero. */
export function lateOrders(board: BoardApi, today: string): LateOrder[] {
  const byOrder = new Map<string, LateOrder>()
  for (const state of PRODUCTION_STATES)
    for (const c of board[state]) {
      if (!isLate(state, c, today)) continue
      const o = byOrder.get(c.orderId)
      if (o) o.procedures += 1
      else byOrder.set(c.orderId, { orderId: c.orderId, orderNumber: c.orderNumber, client: c.client, dueDate: c.dueDate, procedures: 1 })
    }
  return [...byOrder.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.orderNumber.localeCompare(b.orderNumber))
}

export function reopenReasonError(reason: string): string | null {
  const r = reason.replace(/\s+/g, ' ').trim()
  return r.length >= 3 && r.length <= 200 ? null : 'Escribe el motivo (3 a 200 caracteres).'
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
  /** Id del técnico, `UNASSIGNED` o vacío = todos. */
  technician: string
}

/** Filtro de las órdenes sin técnico; también va en la dirección (`/produccion?tecnico=ninguno`). */
export const UNASSIGNED = 'ninguno'

/** Cuántas órdenes del tablero esperan técnico. */
export const unassignedOrders = (board: BoardApi) => new Set(PRODUCTION_STATES.flatMap((s) => board[s].filter((c) => !c.technician).map((c) => c.orderId))).size

/** Filtra cada columna por texto (orden, cliente, procedimiento), área y técnico, sin cambiar el orden del servidor. */
export function filterBoard(board: BoardApi, f: BoardFilter): BoardApi {
  const q = norm(f.q)
  const isOf = (c: BoardCardApi) => !f.technician || (c.technician?.id ?? UNASSIGNED) === f.technician
  const keep = (c: BoardCardApi) => (!f.area || c.area === f.area) && isOf(c) && (!q || [c.orderNumber, c.client, c.workType].some((x) => norm(x).includes(q)))
  return Object.fromEntries(PRODUCTION_STATES.map((s) => [s, board[s].filter(keep)])) as BoardApi
}

/** Tarjetas y piezas de cada columna (la unidad es la pieza fresada, P5). */
export function boardTotals(board: BoardApi): Record<ProductionStateApi, { cards: number; pieces: number }> {
  return Object.fromEntries(PRODUCTION_STATES.map((s) => [s, { cards: board[s].length, pieces: board[s].reduce((t, c) => t + c.pieces, 0) }])) as Record<
    ProductionStateApi,
    { cards: number; pieces: number }
  >
}
