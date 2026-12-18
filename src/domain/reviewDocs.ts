// ===== Bandeja de revisión documental: listas, etiquetas y borrador de orden desde lo leído (puros) =====
// Nunca se inventa información: al formulario solo pasa lo que se pudo leer del documento.
import type { AppState, ExtractedLine, Order, OrderLine, ReviewDoc } from '../models/types'
import { newDraftLine, type OrderDraft } from './orderForm'
import { clientName, patientName, procName } from './names'

type Resolution = Exclude<ReviewDoc['status'], 'pendiente'>

/** Documentos pendientes o resueltos, del más reciente al más antiguo. */
export const reviewList = (s: AppState, status: 'pendiente' | 'resueltos') =>
  s.reviewDocs
    .filter((d) => (status === 'pendiente' ? d.status === 'pendiente' : d.status !== 'pendiente'))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))

export const RESOLUTION_LABEL: Record<Resolution, string> = { creado: 'Orden creada', asociado: 'Asociado', descartado: 'Descartado' }
const RESOLVED_TEXT: Record<Resolution, string> = { creado: 'orden creada', asociado: 'asociado a orden', descartado: 'descartado' }

/** Título del aviso de un documento ya resuelto. */
export const reviewResolvedTitle = (d: ReviewDoc) => `Resuelto: ${RESOLVED_TEXT[d.status as Resolution]}${d.resultOrderId ? ' ' + d.resultOrderId : ''}`

/** Tono de la barra de calidad de lectura. */
export const qualityTone = (q: number) => (q < 50 ? 'bad' : q < 80 ? 'warn' : 'ok')

const ORDER_NUMBER = /^\d{5}$/
/** Orden del aplicativo con el número leído en el documento (solo números de 5 dígitos). */
export const reviewOrder = (s: AppState, d: ReviewDoc): Order | undefined => {
  const id = d.extracted.orderId
  return id && ORDER_NUMBER.test(id) ? s.orders.find((o) => o.id === id) : undefined
}

/** Borrador de orden con lo leído del documento; lo autorizado solo si se leyó autorizado. */
export function reviewDraft(d: ReviewDoc): Partial<OrderDraft> {
  const ex = d.extracted
  return {
    id: ex.orderId && ORDER_NUMBER.test(ex.orderId) ? ex.orderId : '',
    date: ex.date,
    patientName: ex.patient ?? '',
    client: ex.client ?? '',
    payment: ex.payment ?? d.sheetsData?.payment ?? 'pagada',
    notes: '',
    lines: ex.lines.length
      ? ex.lines.map((l) => ({
          ...newDraftLine(),
          procedure: l.procedure ?? '',
          requested: l.qty ? String(l.qty) : '',
          authorized: l.qty && l.authStatus === 'autorizado' ? String(l.qty) : '',
          authStatus: l.authStatus ?? 'pendiente_cotizacion',
          teeth: '',
        }))
      : undefined,
  }
}

/** Procedimientos leídos del documento («?» si no se leyó la cantidad; el texto original si no se reconoció). */
export const extractedLinesSummary = (s: AppState, lines: ExtractedLine[]) =>
  lines.map((l) => (l.qty ?? '?') + ' × ' + (l.procedure ? procName(s, l.procedure) : l.raw)).join(' · ') || '—'

/** Procedimientos de la orden en el aplicativo, con lo autorizado o «en cotización». */
export const appLinesSummary = (s: AppState, o: Order) =>
  o.lines.map((l) => `${l.requested} × ${procName(s, l.procedure)} (${l.authStatus === 'autorizado' ? l.authorized + ' aut.' : 'en cotización'})`).join(' · ')

/** Órdenes a las que se puede asociar un documento, de la más nueva a la más antigua. */
export const associateOptions = (s: AppState) =>
  [...s.orders]
    .sort((a, b) => b.id.localeCompare(a.id))
    .map((x) => ({ value: x.id, label: `${x.id} · ${patientName(s, x.patient)} · ${clientName(s, x.client)}` }))

/** Unidades autorizadas confirmadas: entre 1 y lo solicitado. */
export const isValidAuthorization = (qty: string, l?: OrderLine) => !!l && +qty >= 1 && +qty <= l.requested
