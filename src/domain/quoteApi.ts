// ===== Cotización de un trabajo (puro) =====
// Las reglas las decide el servidor (`orders/domain/quote.ts`); aquí se muestran y se valida lo que se escribe.
import { statusNoteError } from './orderDetailApi'
import { parsePrice } from './productsApi'

export type QuoteStatusApi = 'NEEDS_VALUE' | 'AWAITING_ANSWER' | 'ACCEPTED'
export type QuoteAnswerApi = 'ACCEPTED' | 'APPROVED' | 'REJECTED'

export const QUOTE_ANSWER_OPTIONS: { value: QuoteAnswerApi; label: string; help: string }[] = [
  { value: 'ACCEPTED', label: 'El cliente aceptó', help: 'El trabajo sigue y se suma al total.' },
  { value: 'REJECTED', label: 'El cliente no aceptó', help: 'El trabajo queda rechazado y no se cobra.' },
  { value: 'APPROVED', label: 'Aprobar sin preguntarle', help: 'El trabajo sigue y se suma al total. Pide un motivo.' },
]

/** Cómo se lee cada respuesta en el historial. */
export const QUOTE_ANSWER_LABEL: Record<QuoteAnswerApi, string> = {
  ACCEPTED: 'Aceptada por el cliente',
  REJECTED: 'No aceptada por el cliente',
  APPROVED: 'Aprobada por VANTIA',
}

export interface QuoteValueBody {
  unitPrice: number
  reason?: string
}
export interface QuoteAnswerBody {
  answer: QuoteAnswerApi
  reason?: string
}
export type QuoteValueErrors = { unitPrice?: string; reason?: string }

/** Cambiar un valor ya aceptado pide motivo: la cotización vuelve a esperar respuesta. */
export function quoteValueBody(
  rawValue: string,
  reason: string,
  status: QuoteStatusApi,
): { ok: true; body: QuoteValueBody } | { ok: false; errors: QuoteValueErrors } {
  const unitPrice = parsePrice(rawValue)
  const accepted = status === 'ACCEPTED'
  const reasonError = (accepted && statusNoteError(reason)) || undefined
  if (unitPrice === null || reasonError) {
    return { ok: false, errors: { unitPrice: unitPrice === null ? 'Escribe el valor en pesos, sin centavos.' : undefined, reason: reasonError } }
  }
  return { ok: true, body: { unitPrice, ...(accepted && { reason: reason.trim() }) } }
}

export function quoteAnswerBody(answer: QuoteAnswerApi, reason: string): { ok: true; body: QuoteAnswerBody } | { ok: false; error: string } {
  if (answer !== 'APPROVED') return { ok: true, body: { answer } }
  const error = statusNoteError(reason)
  return error ? { ok: false, error } : { ok: true, body: { answer, reason: reason.trim() } }
}
