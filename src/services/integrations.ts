// ===== Servicios simulados de integración (Google Sheets, Apps Script, correo, OCR) =====
// Interfaces pensadas para reemplazarse por llamadas reales sin tocar la UI.
import type { AppState, AuditEvent, Order, RemoteEvent, ReviewDoc, SyncRun } from '../models/types'
import { pad } from '../data/seed'
import { uid } from '../domain/labels'
import { reconcileDiscrepancies } from '../domain/rules'

const ev = (e: Omit<AuditEvent, 'id'>): AuditEvent => ({ id: uid('E'), ...e })

/** Procesa la cola de cambios de Google Sheets de forma idempotente (upsert por número de orden). */
export function processRemote(s: AppState, now: string, manual: boolean): { state: AppState; run: SyncRun } {
  const run: SyncRun = { id: uid('S'), at: now, newOrders: [], updated: [], documents: 0, review: 0, errors: [], manual }
  let orders = [...s.orders]
  const audit = [...s.audit]
  const reviewDocs = [...s.reviewDocs]
  const remaining: RemoteEvent[] = []

  for (const e of s.remote) {
    if (e.kind === 'nueva_orden') {
      if (e.failOnce && !e.failed) {
        run.errors.push({
          id: uid('ERR'),
          eventId: e.id,
          message: `Tiempo de espera agotado al descargar ${e.order.documents[0]?.name ?? 'el PDF'} desde el correo de órdenes.`,
        })
        remaining.push({ ...e, failed: true })
        continue
      }
      const existing = orders.find((o) => o.id === e.order.id)
      if (existing) {
        orders = orders.map((o) => (o.id === e.order.id ? { ...o, payment: e.order.payment } : o))
        run.updated.push(e.order.id)
        audit.push(ev({ at: now, type: 'sincronizacion', title: `Orden ${e.order.id} actualizada (sin duplicar)`, orderId: e.order.id }))
      } else if (e.order.payment === 'pendiente') {
        remaining.push(e) // Solo se crean órdenes pagadas o parcialmente pagadas
      } else {
        orders.push({ ...e.order, createdAt: e.order.createdAt })
        run.newOrders.push(e.order.id)
        run.documents += e.order.documents.length
        audit.push(
          ev({
            at: now,
            type: 'orden_creada',
            title: `Orden ${e.order.id} creada automáticamente`,
            detail: 'Google Sheets + PDF del correo de órdenes',
            orderId: e.order.id,
          }),
        )
        audit.push(ev({ at: now, type: 'pago', title: `Estado de pago: ${e.order.payment}`, orderId: e.order.id, after: e.order.payment }))
      }
    } else if (e.kind === 'pago') {
      const o = orders.find((x) => x.id === e.orderId)
      if (o && o.payment !== e.payment) {
        audit.push(ev({ at: now, type: 'pago', title: `Pago actualizado en orden ${o.id}`, orderId: o.id, before: o.payment, after: e.payment }))
        orders = orders.map((x) => (x.id === e.orderId ? { ...x, payment: e.payment } : x))
        run.updated.push(e.orderId)
      }
    } else if (e.kind === 'cotizacion') {
      const o = orders.find((x) => x.id === e.orderId)
      const l = o?.lines.find((x) => x.id === e.lineId)
      if (o && l) {
        orders = orders.map((x) =>
          x.id !== o.id ? x : { ...x, lines: x.lines.map((y) => (y.id === l.id ? { ...y, authStatus: 'autorizado', authorized: e.authorized } : y)) },
        )
        run.updated.push(o.id)
        audit.push(
          ev({
            at: now,
            type: 'autorizacion',
            title: `Cotización aceptada: ${e.authorized} u. autorizadas`,
            detail: 'Confirmado por Google Sheets',
            orderId: o.id,
            before: 'Pendiente de cotización',
            after: 'Autorizado',
          }),
        )
      }
    } else if (e.kind === 'autorizacion_ambigua') {
      const doc: ReviewDoc = {
        id: uid('RV'),
        fileName: `autorizacion_${e.orderId}.eml`,
        kind: 'pdf',
        receivedAt: now,
        source: 'Apps Script',
        issue: 'autorizacion_ambigua',
        issueDetail: `No es posible determinar qué procedimiento se autorizó. ${e.text}`,
        quality: 97,
        status: 'pendiente',
        extracted: { orderId: e.orderId, lines: [{ raw: e.text }] },
        sheetsData: { orderId: e.orderId, payment: 'parcial', summary: 'Cotización con respuesta ambigua' },
      }
      reviewDocs.unshift(doc)
      run.review++
      audit.push(ev({ at: now, type: 'documento', title: `Autorización ambigua enviada a revisión (${e.orderId})`, orderId: e.orderId }))
    } else if (e.kind === 'repetida') {
      run.updated.push(e.orderId)
      audit.push(ev({ at: now, type: 'sincronizacion', title: `Fila repetida de ${e.orderId}: actualizada sin duplicar`, orderId: e.orderId }))
    }
  }
  audit.push(
    ev({
      at: now,
      type: 'sincronizacion',
      title: manual ? 'Sincronización manual' : 'Sincronización automática',
      detail: `${run.newOrders.length} nuevas · ${run.updated.length} actualizadas · ${run.errors.length} errores`,
    }),
  )
  const syncRuns = [run, ...s.syncRuns].slice(0, 30)
  let state: AppState = { ...s, orders, audit, reviewDocs, remote: remaining, syncRuns, lastSync: now }
  state = reconcileDiscrepancies(state, now)
  return { state, run }
}

/** Simula que el sistema externo confirma la aceptación de una cotización. */
export function queueQuoteAccepted(s: AppState, orderId: string, lineId: string, authorized: number): AppState {
  return { ...s, remote: [...s.remote, { id: uid('RE'), kind: 'cotizacion', orderId, lineId, authorized }] }
}

const EXTRA = [
  {
    p: 6,
    c: 1,
    lines: [
      ['corona', 1, 1],
      ['pilar', 1, 1],
    ],
  },
  { p: 13, c: 3, lines: [['carilla', 4, 4]] },
  {
    p: 8,
    c: 5,
    lines: [
      ['provisional', 2, 2],
      ['corona', 2, 0, 'pendiente_cotizacion'],
    ],
  },
  { p: 10, c: 7, lines: [['incrustacion', 2, 2]] },
] as const
/** Genera actividad externa nueva para demostrar sincronizaciones posteriores. */
export function simulateExternalActivity(s: AppState, now: string): AppState {
  const nums = [...s.orders.map((o) => +o.id), ...s.remote.flatMap((e) => (e.kind === 'nueva_orden' ? [+e.order.id] : [])), 41]
  const n = Math.max(...nums) + 1
  const spec = EXTRA[n % EXTRA.length]
  const id = pad(n)
  const order: Order = {
    id,
    createdAt: now,
    patient: 'p' + spec.p,
    client: 'c' + spec.c,
    origin: 'sheets',
    payment: spec.lines.some((l) => l[3]) ? 'parcial' : 'pagada',
    lines: spec.lines.map((l, i) => ({
      id: `L${id}-${i + 1}`,
      procedure: l[0],
      requested: l[1],
      authorized: l[2],
      authStatus: (l[3] as 'pendiente_cotizacion') ?? 'autorizado',
      material: s.catalogs.procedures.find((p) => p.id === l[0])?.defaultMaterial,
    })),
    documents: [{ id: 'DOC-' + id, name: `orden_${id}.pdf`, kind: 'pdf', source: 'Correo de órdenes VANTIA', receivedAt: now }],
  }
  const unpaid = s.orders.find((o) => o.payment === 'pendiente')
  const extra: RemoteEvent[] = unpaid ? [{ id: uid('RE'), kind: 'pago', orderId: unpaid.id, payment: 'parcial' }] : []
  return { ...s, remote: [...s.remote, { id: uid('RE'), kind: 'nueva_orden', order }, ...extra] }
}

/** OCR simulado. Nunca inventa datos: lo que no se lee queda vacío y va a revisión. */
export interface DemoDoc {
  fileName: string
  kind: 'pdf' | 'foto'
  label: string
  description: string
}
export const DEMO_DOCS: DemoDoc[] = [
  {
    fileName: 'orden_00040.pdf',
    kind: 'pdf',
    label: 'PDF legible · orden 00040',
    description: 'Documento nítido con número de orden y procedimientos claros.',
  },
  {
    fileName: 'foto_orden_00041.jpg',
    kind: 'foto',
    label: 'Fotografía borrosa · orden 00041',
    description: 'Foto tomada con el celular, parcialmente desenfocada.',
  },
  { fileName: 'orden_00033_copia.pdf', kind: 'pdf', label: 'PDF de una orden existente', description: 'Copia de la orden 00033 ya registrada.' },
]

export function extractDocument(s: AppState, fileName: string, kind: 'pdf' | 'foto', now: string): { order?: Order; review?: ReviewDoc } {
  const num = fileName.match(/(\d{5})/)?.[1]
  const base = { id: uid('RV'), fileName, kind, receivedAt: now, source: 'Carga manual', status: 'pendiente' as const }
  if (fileName === 'orden_00040.pdf' && !s.orders.some((o) => o.id === '00040')) {
    return {
      order: {
        id: '00040',
        createdAt: now,
        patient: 'p7',
        client: 'c2',
        origin: 'pdf',
        payment: 'pagada',
        notes: 'Creada automáticamente desde PDF legible.',
        lines: [
          { id: 'L00040-1', procedure: 'corona', requested: 2, authorized: 2, authStatus: 'autorizado', material: 'zr', teeth: '14, 15' },
          { id: 'L00040-2', procedure: 'provisional', requested: 2, authorized: 2, authStatus: 'autorizado', material: 'pmma' },
        ],
        documents: [{ id: uid('DOC'), name: fileName, kind, source: 'Carga manual', receivedAt: now }],
      },
    }
  }
  if (fileName === 'foto_orden_00041.jpg') {
    return {
      review: {
        ...base,
        issue: 'baja_calidad',
        issueDetail: 'Fotografía desenfocada: se leyó el número de orden, pero no el paciente ni las cantidades.',
        quality: 47,
        extracted: { orderId: '00041', client: 'c3', lines: [{ raw: 'Coron… zirc…', procedure: 'corona' }, { raw: 'Ca… (ilegible)' }] },
      },
    }
  }
  if (num && s.orders.some((o) => o.id === num)) {
    const o = s.orders.find((x) => x.id === num)!
    return {
      review: {
        ...base,
        issue: 'duplicada',
        issueDetail: `La orden ${num} ya existe. Puedes asociar el documento a la orden existente o descartarlo.`,
        quality: 94,
        extracted: {
          orderId: num,
          patient: s.patients.find((p) => p.id === o.patient)?.name,
          client: o.client,
          payment: o.payment,
          lines: o.lines.map((l) => ({ raw: `${l.requested} × ${l.procedure}`, procedure: l.procedure, qty: l.requested, authStatus: l.authStatus })),
        },
      },
    }
  }
  if (num) {
    return {
      review: {
        ...base,
        issue: 'incompleta',
        issueDetail: `Se identificó el número ${num}, pero no fue posible extraer paciente, doctor ni procedimientos del archivo cargado.`,
        quality: 60,
        extracted: { orderId: num, lines: [] },
      },
    }
  }
  return {
    review: {
      ...base,
      issue: 'sin_numero',
      issueDetail: 'No se encontró un número de orden en el documento cargado. Completa los datos manualmente.',
      quality: kind === 'foto' ? 52 : 70,
      extracted: { lines: [] },
    },
  }
}
