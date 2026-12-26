// ===== Verificación de fresado contra el servidor: validación, sugerencias y nombres (puro) =====
// La unidad es la pieza fresada válida. Lo que el servidor decide (faltan/sobran, estado de la orden) solo se muestra.

import type { VerifyEntry } from './verification'

export type LineStatusApi = 'PENDING' | 'VERIFIED' | 'DISCREPANCY' | 'PENDING_QUOTE' | 'REJECTED'
export type OrderVerificationApi = 'PENDING' | 'PARTIAL' | 'DISCREPANCIES' | 'COMPLETE' | 'NOT_REQUIRED'
type Tone = 'ok' | 'warn' | 'bad' | 'mute' | 'brand'

export const LINE_STATUS_LABEL: Record<LineStatusApi, string> = {
  PENDING: 'Pendiente',
  VERIFIED: 'Verificado',
  DISCREPANCY: 'Con discrepancia',
  PENDING_QUOTE: 'En cotización',
  REJECTED: 'Rechazado',
}
export const LINE_STATUS_TONE: Record<LineStatusApi, Tone> = { PENDING: 'mute', VERIFIED: 'ok', DISCREPANCY: 'bad', PENDING_QUOTE: 'warn', REJECTED: 'mute' }

/** Solo lo autorizado se verifica; lo que espera cotización o se rechazó, no. */
export const isVerifiable = (s: LineStatusApi) => s !== 'PENDING_QUOTE' && s !== 'REJECTED'

/** Pantalla donde se verifica la orden o, si se dice, uno de sus trabajos. */
export const verifyPath = (orderId: string, procedureId?: string) => `/ordenes/${orderId}/verificar${procedureId ? `?linea=${procedureId}` : ''}`

export const ORDER_VERIFICATION_LABEL: Record<OrderVerificationApi, string> = {
  PENDING: 'Sin verificar',
  PARTIAL: 'Parcial',
  DISCREPANCIES: 'Con discrepancias',
  COMPLETE: 'Completa',
  NOT_REQUIRED: 'No requiere',
}
export const ORDER_VERIFICATION_TONE: Record<OrderVerificationApi, Tone> = {
  PENDING: 'mute',
  PARTIAL: 'warn',
  DISCREPANCIES: 'bad',
  COMPLETE: 'ok',
  NOT_REQUIRED: 'mute',
}

/** Lo que falta para completar el procedimiento; si ya no falta, una pieza. */
export const suggestedPieces = (line: { requested: number; valid: number }) => Math.max(1, line.requested - line.valid)

/** Motivo de un reproceso o de una reversión: mismo límite que el servidor (3 a 200 caracteres, sin espacios sobrantes). */
export function reasonError(raw: string): string | null {
  const r = raw.trim()
  if (!r) return 'Escribe el motivo.'
  return r.length < 3 || r.length > 200 ? 'El motivo tiene de 3 a 200 caracteres.' : null
}

export function differenceText(diff: number): string {
  if (diff === 0) return 'Completo'
  const n = Math.abs(diff)
  return diff < 0 ? `${n === 1 ? 'Falta' : 'Faltan'} ${n}` : `${n === 1 ? 'Sobra' : 'Sobran'} ${n}`
}

interface DiscLike {
  id: string
  status: string
  number: string | null
  historicalCode: string | null
}

export const discTag = (d: DiscLike | undefined) => (d ? (d.number ?? d.historicalCode ?? 'Sin número') : 'Disco desconocido')

/** El servidor solo acepta discos que alguna vez se entregaron: primero los en uso, luego los retirados. */
export function verifiableDiscs<D extends DiscLike>(discs: D[]): D[] {
  const rank = (d: D) => (d.status === 'IN_USE' ? 0 : 1)
  return discs
    .filter((d) => d.status === 'IN_USE' || d.status === 'RETIRED')
    .sort((a, b) => rank(a) - rank(b) || discTag(a).localeCompare(discTag(b), 'es', { numeric: true }))
}

/** Lo técnico de una referencia, para reconocer el disco de un vistazo: `98×18 A2 · Zirconio · Aidite · ST`. */
export const discSpecs = (d: { reference: string }, ref?: { material: string; brand: string; discType: string }) =>
  [d.reference, ref?.material, ref?.brand, ref?.discType].filter(Boolean).join(' · ')

const normalTag = (raw: string) => raw.trim().toLowerCase().replace(/^#/, '')
/** Las medidas se escriben `98x18` o `98×18`. */
const times = (raw: string) => raw.replace(/x/g, '×')

/** Busca por número (con o sin `#`) o por cualquier dato de la referencia; el número exacto va primero. */
export function searchDiscs<D extends DiscLike>(discs: D[], specsOf: (d: D) => string, q: string): D[] {
  const text = times(normalTag(q))
  const exact = (d: D) => Number(sameTag(discTag(d), q))
  return verifiableDiscs(discs)
    .filter((d) => times(`${normalTag(discTag(d))} ${specsOf(d).toLowerCase()}`).includes(text))
    .sort((a, b) => exact(b) - exact(a))
}

/** El mismo número, escrito con o sin `#` y en mayúsculas o minúsculas. */
export const sameTag = (a: string, b: string) => normalTag(a) === normalTag(b)

export const MAX_PIECES = 999
export const totalPieces = (entries: VerifyEntry[]) => entries.reduce((t, e) => t + e.qty, 0)

/** Por qué todavía no se pueden registrar esos discos; null si está bien. `used`: los que ya están en ese trabajo. */
export function entriesError(entries: VerifyEntry[], used: string[] = []): string | null {
  const discs = entries.map((e) => e.disc)
  if (discs.some((d) => !d)) return 'Elige el disco de cada fila.'
  if (new Set(discs).size !== discs.length) return 'Hay un disco repetido: suma sus piezas en una sola fila.'
  if (discs.some((d) => used.includes(d))) return 'Ese disco ya está registrado en este trabajo. Reviértelo y regístralo con el total.'
  return entries.some((e) => e.qty < 1 || e.qty > MAX_PIECES) ? 'Cada disco lleva de 1 a 999 piezas.' : null
}
