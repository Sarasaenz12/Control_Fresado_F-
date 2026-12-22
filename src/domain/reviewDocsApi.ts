// ===== Revisión documental contra el servidor: validación, motivos y lectura propuesta (puro) =====

export type DocumentKindApi = 'WORK_ORDER' | 'PRICE_TICKET'
export type ReviewReasonApi =
  'NUMBER_NOT_FOUND' | 'NUMBER_AMBIGUOUS' | 'ORDER_NOT_FOUND' | 'ALREADY_LINKED' | 'PDF_INCOMPLETE' | 'CONTENT_UNREADABLE' | 'NUMBER_MISMATCH' | 'KIND_MISMATCH'

export const DOCUMENT_KIND_LABEL: Record<DocumentKindApi, string> = { WORK_ORDER: 'Orden de trabajo', PRICE_TICKET: 'Ticket de precios' }

/** Por qué el servidor no pudo asociar el PDF solo. */
export const REVIEW_REASON_LABEL: Record<ReviewReasonApi, string> = {
  NUMBER_NOT_FOUND: 'El nombre no trae número de orden',
  NUMBER_AMBIGUOUS: 'El nombre trae varios números',
  ORDER_NOT_FOUND: 'La orden aún no existe',
  ALREADY_LINKED: 'Esa orden ya tiene un PDF de esta clase',
  PDF_INCOMPLETE: 'El PDF está incompleto',
  CONTENT_UNREADABLE: 'No se pudo leer el contenido',
  NUMBER_MISMATCH: 'El número del PDF no coincide con el del nombre',
  KIND_MISMATCH: 'El PDF es de otra clase que la indicada',
}

/** Lo que el servidor leyó del PDF: una propuesta para revisar, nunca un dato que se complete solo. */
export interface DocumentReadingApi {
  documentType: DocumentKindApi
  number: string
  items: { name: string; detail: string | null; quantity: number; toQuote: boolean }[]
}

export const MAX_PDF_BYTES = 50 * 1024 * 1024

/**
 * Número de orden escrito por Camila: antiguo de 1 a 5 dígitos (`26`) o con la letra del tipo de cliente (`D001`,
 * `d-1`, `N° T45`). Solo se revisa la forma; el servidor lo normaliza (`26` → `00026`, `d-1` → `D001`) y decide.
 */
const ORDER_NUMBER = /^(?:(?:n\s*[°º]|no\.?|#)\s*)?(?:[dt][\s-]*(\d{1,7})|(\d{1,5}))$/i

export function assignNumberError(raw: string): string | null {
  const n = raw.trim()
  if (!n) return 'Escribe el número de la orden.'
  const match = ORDER_NUMBER.exec(n)
  const digits = match?.[1] ?? match?.[2]
  return digits && Number(digits) > 0 ? null : 'Escribe el número como 00026 o con su letra, D001 o T001.'
}

export function uploadError(file: { name: string; type: string; size: number } | null): string | null {
  if (!file) return 'Elige un PDF.'
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return 'Solo se aceptan archivos PDF.'
  return file.size > MAX_PDF_BYTES ? 'El PDF pesa más de 50 MB.' : null
}

export function fileSize(bytes: number): string {
  const kb = bytes / 1024
  return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${Math.round((kb / 1024) * 10) / 10} MB`
}

export const readingLines = (r: DocumentReadingApi | null): string[] =>
  (r?.items ?? []).map((i) => `${i.quantity} × ${i.name}${i.detail ? ` — ${i.detail}` : ''}${i.toQuote ? ' · a cotizar' : ''}`)
