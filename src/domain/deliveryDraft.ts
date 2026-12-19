// ===== Entrega de un disco a fresado contra el servidor (puro) =====
// Refleja las reglas del backend: el disco se entrega con número (Camila lo asigna antes, en una de las tres series)
// y solo a un técnico activo. El servidor sigue siendo la autoridad.

/** Series de numeración (decisión de Sara, 11-dic-2026): cada una con su propio consecutivo. */
export type DiscSeries = 'NUMERIC' | 'PM' | 'J'

export const SERIES_LABEL: Record<DiscSeries, string> = {
  NUMERIC: 'Zirconio (#)',
  PM: 'PMMA (PM)',
  J: 'Clínica (J)',
}

export const MAX_SEQUENCE = 999_999

/** Serie que se sugiere por el material; Camila puede elegir otra. */
export const defaultSeries = (material: string): DiscSeries => (/pmma/i.test(material) ? 'PM' : 'NUMERIC')

/** Cómo se muestra el número, igual que en el servidor: `#228`, `PM10`, `J01`. */
export const formatDiscNumber = (series: DiscSeries, sequence: number) =>
  series === 'NUMERIC' ? `#${sequence}` : `${series}${String(sequence).padStart(2, '0')}`

export interface DeliveryDraft {
  discId: string
  recipientId: string
  /** El disco elegido aún no tiene número: se asigna antes de entregarlo. */
  needsNumber: boolean
  sequence: number
}

/** Errores por campo (`discId`, `recipientId`, `sequence`); vacío si la entrega es válida. */
export function deliveryErrors(d: DeliveryDraft): Record<string, string> {
  const e: Record<string, string> = {}
  if (!d.discId) e.discId = 'Elige el disco que se entrega.'
  if (!d.recipientId) e.recipientId = 'Elige quién recibe el disco.'
  if (d.needsNumber && (!Number.isInteger(d.sequence) || d.sequence < 1 || d.sequence > MAX_SEQUENCE))
    e.sequence = `Escribe un número entero entre 1 y ${MAX_SEQUENCE}.`
  return e
}

interface UserLike {
  name: string
  role: string
  active: boolean
}

/** Quienes pueden recibir un disco: técnicos activos, por nombre. */
export const activeTechnicians = <U extends UserLike>(users: U[]) =>
  users.filter((u) => u.active && u.role === 'TECHNICIAN').sort((a, b) => a.name.localeCompare(b.name))

interface DiscLike {
  id: string
  number: string | null
  historicalCode: string | null
}

/**
 * Opciones para elegir el disco: los que tienen número o código histórico, uno a uno y en orden; los que no tienen
 * ninguno son intercambiables, así que van en una sola opción (con cuántos hay) que toma el primero.
 */
export function discChoices(discs: DiscLike[]): { id: string; label: string }[] {
  const tag = (d: DiscLike) => d.number ?? d.historicalCode
  const labeled = discs.filter((d) => tag(d) !== null).map((d) => ({ id: d.id, label: tag(d) as string }))
  const blank = discs.filter((d) => tag(d) === null)
  return [
    ...labeled.sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true })),
    ...(blank.length ? [{ id: blank[0].id, label: `Sin número (${blank.length})` }] : []),
  ]
}
