// ===== Ficha de una orden del servidor: resumen de procedimientos, área y nombres (puro) =====
import type { OrderAreaApi } from './orderListApi'

export type AuthorizationApi = 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED'

/** Las mismas palabras que el modo local (`AUTH_LABEL`). */
export const AUTHORIZATION_LABEL: Record<AuthorizationApi, string> = {
  AUTHORIZED: 'Autorizado',
  PENDING_QUOTE: 'Pendiente de cotización',
  REJECTED: 'Rechazado',
}

/**
 * Lo que Camila puede elegir en un trabajo. Uno por cotizar se autoriza con la respuesta de su cotización, no aquí;
 * si ya estaba autorizado (le cambiaron el valor en producción), se sigue viendo así.
 */
export const authorizationOptions = (p: { authorization: AuthorizationApi; price: { status: string } }) =>
  (Object.keys(AUTHORIZATION_LABEL) as AuthorizationApi[])
    .filter((a) => a !== 'AUTHORIZED' || a === p.authorization || p.price.status !== 'TO_QUOTE')
    .map((value) => ({ value, label: AUTHORIZATION_LABEL[value] }))

/** Piezas pedidas; autorizadas (las que se fresan: todas menos las rechazadas); de ellas, las que esperan cotización; y rechazadas. */
export function procedureSummary(procs: { pieces: number; authorization: AuthorizationApi }[]) {
  const sum = (ok: (a: AuthorizationApi) => boolean) => procs.filter((x) => ok(x.authorization)).reduce((t, x) => t + x.pieces, 0)
  return {
    requested: sum(() => true),
    authorized: sum((a) => a !== 'REJECTED'),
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
