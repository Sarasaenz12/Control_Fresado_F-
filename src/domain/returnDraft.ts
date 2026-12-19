// ===== Devolución de un disco contra el servidor (puro) =====
// Refleja las reglas del backend: fecha final obligatoria (no futura; el servidor también comprueba que no sea
// anterior a la entrega) y Camila elige el resultado (P4): agotado → retirado; reutilizable → disponible, mismo número.

export type ReturnOutcome = 'EXHAUSTED' | 'REUSABLE'

export const RETURN_OUTCOME_LABEL: Record<ReturnOutcome, string> = {
  EXHAUSTED: 'Agotado, retirar',
  REUSABLE: 'Reutilizable, volver a disponible',
}

export interface ReturnDraft {
  /** Fecha final de uso, `AAAA-MM-DD`. */
  endDate: string
  outcome: ReturnOutcome | ''
}

/** Errores por campo (`endDate`, `outcome`); vacío si la devolución es válida. */
export function returnErrors(d: ReturnDraft, today: string): Record<string, string> {
  const e: Record<string, string> = {}
  if (!d.endDate) e.endDate = 'Escribe la fecha final de uso.'
  else if (d.endDate > today) e.endDate = 'La fecha final no puede estar en el futuro.'
  if (!d.outcome) e.outcome = 'Elige si el disco se retira o vuelve a existencias.'
  return e
}

/** Qué pasó con el disco, para el aviso al terminar. */
export const returnSummary = ({ number, outcome }: { number: string; outcome: ReturnOutcome }) =>
  outcome === 'EXHAUSTED' ? `Disco ${number} retirado: no vuelve a existencias.` : `Disco ${number} vuelve a disponibles con el mismo número.`

/** Búsqueda de un disco por número (con o sin #), código histórico o referencia. */
export function matchesDisc(d: { number: string | null; historicalCode: string | null; reference: string }, q: string) {
  const t = q.trim().toLowerCase().replace(/^#/, '')
  return !t || [d.number ?? '', d.historicalCode ?? '', d.reference].some((x) => x.toLowerCase().replace(/^#/, '').includes(t))
}
