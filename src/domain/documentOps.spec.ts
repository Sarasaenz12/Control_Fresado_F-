import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { applyReviewDoc, applyReviewResolution } from './documentOps'

const base = buildSeed()
const doc = base.reviewDocs.find((d) => d.status === 'pendiente')!
const order = base.orders[0]

describe('applyReviewDoc', () => {
  it('pone el documento al frente de la cola y lo audita', () => {
    const nuevo = { ...doc, id: 'DOC-NUEVO', fileName: 'ficticio.pdf' }
    const st = applyReviewDoc(base, nuevo)
    expect(st.reviewDocs[0].id).toBe('DOC-NUEVO')
    expect(st.reviewDocs).toHaveLength(base.reviewDocs.length + 1)
    expect(st.audit.at(-1)).toMatchObject({ type: 'documento', detail: nuevo.issueDetail })
    expect(st.audit.at(-1)!.title).toContain('ficticio.pdf')
  })
})

describe('applyReviewResolution', () => {
  const draft = { ...order, id: 'ORD-REV', documents: [] }

  it('creado: agrega la orden con el documento adjunto y marca el documento', () => {
    const st = applyReviewResolution(base, doc.id, 'creado', { order: draft })
    const created = st.orders.find((o) => o.id === 'ORD-REV')!
    expect(created.documents).toHaveLength(1)
    expect(created.documents[0]).toMatchObject({ name: doc.fileName, kind: doc.kind })
    expect(created.documents[0].source).toContain('revisión manual')
    const r = st.reviewDocs.find((d) => d.id === doc.id)!
    expect(r).toMatchObject({ status: 'creado', resultOrderId: 'ORD-REV' })
    expect(r.resolvedAt).toBeTruthy()
    expect(st.audit.some((a) => a.type === 'orden_creada' && a.orderId === 'ORD-REV')).toBe(true)
  })

  it('asociado: adjunta el documento a la orden existente', () => {
    const st = applyReviewResolution(base, doc.id, 'asociado', { orderId: order.id })
    expect(st.orders.find((o) => o.id === order.id)!.documents).toHaveLength(order.documents.length + 1)
    expect(st.reviewDocs.find((d) => d.id === doc.id)).toMatchObject({ status: 'asociado', resultOrderId: order.id })
    expect(st.audit.some((a) => a.type === 'documento' && a.orderId === order.id)).toBe(true)
  })

  it('asociado con datos corregidos: reemplaza procedimientos, paciente y cliente', () => {
    const corr = { ...order, patient: 'otro-paciente', lines: [] }
    const st = applyReviewResolution(base, doc.id, 'asociado', { orderId: order.id, order: corr })
    const o = st.orders.find((x) => x.id === order.id)!
    expect(o.patient).toBe('otro-paciente')
    expect(o.lines).toEqual([])
  })

  it('descartado: no toca órdenes, conserva el motivo en la auditoría', () => {
    const st = applyReviewResolution(base, doc.id, 'descartado', { reason: 'ilegible' })
    expect(st.orders).toEqual(base.orders)
    expect(st.reviewDocs.find((d) => d.id === doc.id)!.status).toBe('descartado')
    expect(st.audit.at(-1)).toMatchObject({ type: 'documento', reason: 'ilegible' })
  })

  it('no modifica el estado recibido', () => {
    const before = JSON.stringify(base)
    applyReviewResolution(base, doc.id, 'creado', { order: draft })
    expect(JSON.stringify(base)).toBe(before)
  })
})
