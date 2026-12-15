// ===== Operaciones puras de documentos en revisión (estado → estado) =====
// Sin React ni servicios: el store solo las aplica. Ver docs/arquitectura.md.
import type { AppState, Order, ReviewDoc } from '../models/types'
import { auditEvent } from './events'
import { nowIso, uid } from './labels'
import { reconcileDiscrepancies } from './rules'

export type ReviewAction = 'creado' | 'asociado' | 'descartado'
export interface ReviewResolution {
  order?: Order
  orderId?: string
  reason?: string
}

/** Envía un documento a la cola de revisión manual (queda de primero). */
export function applyReviewDoc(st: AppState, review: ReviewDoc): AppState {
  return {
    ...st,
    reviewDocs: [review, ...st.reviewDocs],
    audit: [...st.audit, auditEvent({ type: 'documento', title: `Documento enviado a revisión: ${review.fileName}`, detail: review.issueDetail })],
  }
}

/** Resuelve un documento en revisión: crear la orden, asociarlo a una existente o descartarlo. */
export function applyReviewResolution(st: AppState, docId: string, action: ReviewAction, p: ReviewResolution): AppState {
  const now = nowIso()
  const doc = st.reviewDocs.find((d) => d.id === docId)!
  let orders = st.orders
  const audit = [...st.audit]
  const attached = { id: uid('DOC'), name: doc.fileName, kind: doc.kind, source: doc.source + ' · revisión manual', receivedAt: doc.receivedAt }
  if (action === 'creado' && p.order) {
    orders = [...orders, { ...p.order, documents: [attached] }]
    audit.push(auditEvent({ type: 'orden_creada', title: `Orden ${p.order.id} creada desde revisión documental`, orderId: p.order.id, detail: doc.fileName }))
  }
  if (action === 'asociado' && p.orderId) {
    orders = orders.map((o) =>
      o.id === p.orderId
        ? { ...o, documents: [...o.documents, attached], ...(p.order ? { lines: p.order.lines, patient: p.order.patient, client: p.order.client } : {}) }
        : o,
    )
    audit.push(auditEvent({ type: 'documento', title: `Documento asociado a la orden ${p.orderId}`, orderId: p.orderId, detail: doc.fileName }))
  }
  if (action === 'descartado') audit.push(auditEvent({ type: 'documento', title: `Documento descartado: ${doc.fileName}`, reason: p.reason }))
  return reconcileDiscrepancies(
    {
      ...st,
      orders,
      audit,
      reviewDocs: st.reviewDocs.map((d) => (d.id === docId ? { ...d, status: action, resolvedAt: now, resultOrderId: p.order?.id ?? p.orderId } : d)),
    },
    now,
  )
}
