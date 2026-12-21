// ===== Corregir el número de un disco contra el servidor (puro) =====
// Solo Camila, con motivo, hacia un número libre; el abandonado queda quemado (P2). El servidor decide al guardar:
// aquí solo se valida para no enviar en vano y se explica en vivo si el número escrito se puede usar.
import { MAX_SEQUENCE, type DiscSeries } from './deliveryDraft'

/** `#228` → zirconio 228; `PM10` → PMMA 10; `J01` → clínica 1. Un código histórico (`ZR-00175`) no es un número. */
export function parseDiscNumber(n: string | null): { series: DiscSeries; sequence: number } | null {
  const m = /^(#|PM|J)(\d+)$/.exec(n ?? '')
  if (!m) return null
  return { series: m[1] === '#' ? 'NUMERIC' : (m[1] as DiscSeries), sequence: Number(m[2]) }
}

/** El número nuevo: entero de 1 a 999 999 y distinto del que ya tiene el disco. */
export function sequenceError(raw: string, series: DiscSeries, current: { series: DiscSeries; sequence: number } | null): string | null {
  const v = raw.trim()
  if (!v) return 'Escribe el número nuevo.'
  if (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > MAX_SEQUENCE) return `El número es un entero de 1 a ${MAX_SEQUENCE}.`
  return current && current.series === series && current.sequence === Number(v) ? 'Es el número actual del disco.' : null
}

/** El servidor exige el motivo (3 a 500 caracteres, sin contar los espacios de los extremos). */
export function correctionReasonError(raw: string): string | null {
  const v = raw.trim()
  if (!v) return 'Escribe el motivo de la corrección.'
  if (v.length < 3) return 'El motivo necesita al menos 3 caracteres.'
  return v.length > 500 ? 'El motivo admite hasta 500 caracteres.' : null
}

/** Lo que responde `GET /api/discs/number-availability`, dicho para la persona. */
export function availabilityMessage(a: { number: string; available: boolean; reason: 'TAKEN' | 'BURNED' | null }): string {
  if (a.available) return `${a.number} está libre.`
  return a.reason === 'BURNED' ? `${a.number} quedó quemado por una corrección y no se reutiliza.` : `${a.number} ya es de otro disco.`
}
