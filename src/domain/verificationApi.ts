// ===== Verificación de fresado contra el servidor: validación, sugerencias y nombres (puro) =====
// La unidad es la pieza fresada válida. Lo que el servidor decide (faltan/sobran, estado de la orden) solo se muestra.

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

export interface VerifyDraft {
  discId: string
  /** Como se escribe en el campo. */
  pieces: string
}

export function verifyErrors(d: VerifyDraft): Partial<Record<keyof VerifyDraft, string>> {
  const e: Partial<Record<keyof VerifyDraft, string>> = {}
  if (!d.discId) e.discId = 'Elige el disco con que se fresó.'
  if (!d.pieces.trim()) e.pieces = 'Escribe cuántas piezas válidas salieron.'
  else if (!/^\d+$/.test(d.pieces.trim()) || +d.pieces < 1 || +d.pieces > 999) e.pieces = 'Las piezas van de 1 a 999.'
  return e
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

export interface ReprocessDraft extends VerifyDraft {
  reason: string
}

/** Un reproceso se registra como una verificación (disco y piezas) más su motivo. */
export function reprocessErrors(d: ReprocessDraft): Partial<Record<keyof ReprocessDraft, string>> {
  const reason = reasonError(d.reason)
  return { ...verifyErrors(d), ...(reason && { reason }) }
}
