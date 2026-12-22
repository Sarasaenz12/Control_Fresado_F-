// ===== Ficha de una orden del servidor: resumen de procedimientos, área y nombres (puro) =====
import type { OrderAreaApi } from './orderListApi'

export type AuthorizationApi = 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED'

/** Las mismas palabras que el modo local (`AUTH_LABEL`). */
export const AUTHORIZATION_LABEL: Record<AuthorizationApi, string> = {
  AUTHORIZED: 'Autorizado',
  PENDING_QUOTE: 'Pendiente de cotización',
  REJECTED: 'Rechazado',
}

/** Piezas pedidas, las que cuentan (los rechazados salen del conteo), las que esperan cotización y las rechazadas. */
export function procedureSummary(procs: { pieces: number; authorization: AuthorizationApi }[]) {
  const sum = (ok: (a: AuthorizationApi) => boolean) => procs.filter((x) => ok(x.authorization)).reduce((t, x) => t + x.pieces, 0)
  return {
    requested: sum(() => true),
    countable: sum((a) => a !== 'REJECTED'),
    quoting: sum((a) => a === 'PENDING_QUOTE'),
    rejected: sum((a) => a === 'REJECTED'),
  }
}

/** Solo hay dos áreas: cambiar es pasar a la otra. */
export const otherArea = (a: OrderAreaApi): OrderAreaApi => (a === 'LAB' ? 'CLINIC' : 'LAB')

/**
 * Texto de «Falta información» o motivo de cancelar/reabrir: de 3 a 200 caracteres sin contar espacios repetidos,
 * como lo valida el servidor.
 */
export function statusNoteError(raw: string): string | null {
  const note = raw.replace(/\s+/g, ' ').trim()
  return note.length >= 3 && note.length <= 200 ? null : 'Escribe de 3 a 200 caracteres.'
}
