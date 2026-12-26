// ===== Historial y auditoría leídos del servidor (puro) =====
// La bitácora del backend (`GET /api/audit`) es de solo lectura: aquí solo se arma la consulta y se traduce cada
// entrada a algo legible (acción, registro, quién y qué cambió). Nada se edita ni se borra desde esta pantalla.
import { CLIENT_TYPE_LABEL, type ClientTypeApi } from './clientsApi'
import { paymentDetail, type PaymentApi } from './paymentsApi'
import { QUOTE_ANSWER_LABEL, type QuoteAnswerApi } from './quoteApi'
import { PRODUCT_CATEGORY_LABEL, audienceLabel, auditedPrice, formatPrice, type ProductCategoryApi } from './productsApi'
import { formatDiscNumber, type DiscSeries } from './deliveryDraft'
import { differenceText } from './verificationApi'
import { DISC_STATUS_API_LABEL } from './discsApi'
import { AREA_LABEL, type OrderAreaApi } from './orderListApi'
import { RETURN_OUTCOME_LABEL, type ReturnOutcome } from './returnDraft'
import { fdate } from './labels'

/** Nombres de las acciones que el backend audita (`AUDIT_ACTIONS` en `audit-entry.ts`). */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  DISC_NUMBER_ASSIGNED: 'Número de disco asignado',
  DISC_NUMBER_CORRECTED: 'Número de disco corregido',
  DISC_HISTORICAL_CODE_SET: 'Código histórico registrado',
  DISC_HISTORICAL_REGISTERED: 'Disco histórico registrado',
  DISC_DELIVERED: 'Disco entregado',
  DISC_RETURNED: 'Disco devuelto',
  INTAKE_CREATED: 'Ingreso de discos',
  INTAKE_ATTACHMENT_SET: 'Factura adjuntada al ingreso',
  CATALOG_ITEM_CREATED: 'Opción de catálogo creada',
  CATALOG_ITEM_UPDATED: 'Opción de catálogo editada',
  REFERENCE_CREATED: 'Referencia creada',
  REFERENCE_UPDATED: 'Referencia editada',
  GENERAL_MIN_STOCK_SET: 'Stock mínimo general cambiado',
  ORDER_CREATED: 'Orden creada',
  ORDER_PAYMENT_SYNCED: 'Pago de la orden sincronizado',
  ORDER_PROCEDURE_AUTHORIZATION_CHANGED: 'Autorización de procedimiento cambiada',
  ORDER_AREA_CHANGED: 'Área de la orden cambiada',
  ORDER_DOCUMENT_ATTACHED: 'Documento adjuntado a la orden',
  ORDER_DOCUMENT_LINKED: 'Documento asociado a la orden',
  ORDER_MISSING_INFO_MARKED: 'Falta información marcada',
  ORDER_MISSING_INFO_CLEARED: 'Falta información quitada',
  ORDER_CANCELLED: 'Orden cancelada',
  ORDER_REOPENED: 'Orden reabierta',
  VERIFICATION_CREATED: 'Fresado verificado',
  VERIFICATION_REVERTED: 'Verificación revertida',
  REPROCESS_CREATED: 'Reproceso registrado',
  REPROCESS_REVERTED: 'Reproceso revertido',
  DISCREPANCY_DETECTED: 'Discrepancia detectada',
  DISCREPANCY_RESOLVED: 'Discrepancia resuelta automáticamente',
  PRODUCTION_STATE_CHANGED: 'Estado de producción cambiado',
  ORDER_TECHNICIAN_ASSIGNED: 'Técnico asignado',
  ORDER_WORK_ADDED: 'Trabajo agregado',
  ORDER_WORK_EDITED: 'Trabajo cambiado',
  ORDER_WORK_REMOVED: 'Trabajo quitado',
  ORDER_QUOTE_VALUED: 'Valor de la cotización',
  ORDER_QUOTE_ANSWERED: 'Respuesta de la cotización',
  ORDER_UNITS_CHANGED: 'Cantidad a cobrar corregida',
  ORDER_PRICE_SET: 'Precio puesto',
  ORDER_DISCOUNT_CHANGED: 'Descuento cambiado',
  ORDER_PAYMENT_RECORDED: 'Abono anotado',
  ORDER_PAYMENT_VOIDED: 'Abono anulado',
  ORDER_PAYMENT_RECEIPT_SET: 'Comprobante del abono subido',
  ORDER_CLIENT_CHANGED: 'Orden unida a un cliente',
  CLIENT_CREATED: 'Cliente agregado',
  CLIENT_UPDATED: 'Cliente editado',
  PRODUCT_CREATED: 'Producto creado',
  PRODUCT_UPDATED: 'Producto editado',
  PRODUCT_VERSION_SAVED: 'Textos del producto cambiados',
  PRODUCT_PRICE_CHANGED: 'Precio cambiado',
  PRODUCT_PHOTO_CHANGED: 'Foto del producto cambiada',
  USER_CREATED: 'Usuario creado',
  USER_UPDATED: 'Usuario editado',
}

const ENTITY_LABEL: Record<string, string> = {
  Disc: 'Disco',
  Intake: 'Ingreso',
  CatalogItem: 'Catálogo',
  Reference: 'Referencia',
  DiscReference: 'Referencia',
  InventorySettings: 'Inventario',
  Order: 'Orden',
  OrderProcedure: 'Procedimiento',
  Verification: 'Verificación',
  Reprocess: 'Reproceso',
  User: 'Usuario',
  Product: 'Producto',
  Client: 'Cliente',
}

/** Nombre del tipo de registro; uno que el frontend aún no conoce se muestra tal cual en vez de esconderse. */
export const entityLabel = (entity: string) => ENTITY_LABEL[entity] ?? entity

/** Sin persona (`actorName` nulo) la acción la hizo el sistema: una sincronización o una tarea. */
export const auditActor = (e: { actorName: string | null }) => e.actorName ?? 'Sistema'

export interface AuditFilter {
  action?: string
  /** Un registro concreto: tipo (`Order`, `OrderProcedure`…) e id. */
  entity?: string
  entityId?: string
  /** Días `AAAA-MM-DD` en la zona del laboratorio, inclusive. */
  from?: string
  to?: string
}

/**
 * Qué pedir a la bitácora para el historial de una orden: la orden (creación, cambio de área, pago) y cada uno de sus
 * procedimientos (autorización y estado de producción). La bitácora filtra un registro a la vez.
 */
export const orderAuditTargets = (o: { id: string; procedures: { id: string }[] }) => [
  { entity: 'Order', entityId: o.id },
  ...o.procedures.map((p) => ({ entity: 'OrderProcedure', entityId: p.id })),
]

/** Junta varias respuestas de la bitácora en una línea de tiempo: sin repetidos, lo más reciente primero. */
export function mergeAuditEntries<T extends { id: string; occurredAt: string }>(lists: T[][]): T[] {
  const byId = new Map(lists.flat().map((e) => [e.id, e]))
  return [...byId.values()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}

/** Parámetros de `GET /api/audit`: la página pasa a límite y desplazamiento; los filtros vacíos no se envían. */
export function auditParams({ page, pageSize, ...f }: AuditFilter & { page: number; pageSize: number }) {
  const filters = Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as AuditFilter
  return { limit: pageSize, offset: page * pageSize, ...filters }
}

/** La misma validación del servidor, para avisar antes de pedir: un periodo no puede terminar antes de empezar. */
export function auditRangeError(f: Pick<AuditFilter, 'from' | 'to'>): string | null {
  return f.from && f.to && f.from > f.to ? 'La fecha inicial no puede ser posterior a la final.' : null
}

export interface AuditChange {
  field: string
  before: unknown
  after: unknown
}

type Snapshot = Record<string, unknown> | null

// Los objetos y listas se comparan y muestran como texto; los valores simples quedan como vienen.
const plain = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)

/** Un número de disco viene como serie + secuencia: se muestra como se lee en la app (`#228`, `PM10`, `J01`). */
function withDiscNumber(s: Snapshot): Snapshot {
  if (!s || typeof s.series !== 'string' || typeof s.sequence !== 'number') return s
  const { series, sequence, ...rest } = s
  return { ...rest, número: formatDiscNumber(series as DiscSeries, sequence) }
}

/** Una discrepancia (faltante/excedente con piezas pedidas y válidas) se lee como piezas válidas y estado. */
function withDiscrepancy(s: Snapshot): Snapshot {
  if (!s || !('discrepancy' in s) || typeof s.valid !== 'number' || typeof s.difference !== 'number') return s
  const { discrepancy, requested: _requested, valid, difference, ...rest } = s
  const estado = discrepancy === null ? (valid === 0 ? 'Sin verificar' : 'Completo') : differenceText(difference)
  return { ...rest, válidas: valid, estado }
}

/** Nombre de cada usuario por su id, para leer a quién se entregó un disco. */
export type UserNames = Record<string, string>

/** Registro de un disco histórico: lo que se anotó, en palabras; lo que no se conocía no se lista. */
function withHistoricalDisc(s: Snapshot): Snapshot {
  if (!s || !('deliveredOn' in s)) return s
  const { historicalCode, area, deliveredOn, endedOn, notes, ...rest } = s
  const known: [string, unknown][] = [
    ['código histórico', historicalCode],
    ['área', AREA_LABEL[area as OrderAreaApi] ?? area],
    ['fecha de entrega', deliveredOn && fdate(deliveredOn as string)],
    ['fecha final', endedOn && fdate(endedOn as string)],
    ['observaciones', notes],
  ]
  return { ...rest, ...Object.fromEntries(known.filter(([, v]) => v)) }
}

/**
 * Entrega y devolución de un disco: estado, a quién se entregó, resultado y fecha final en palabras. Quién entregó no se
 * repite (es el autor de la entrada) y nunca se muestra un identificador interno.
 */
function withDiscMovement(s: Snapshot, names: UserNames): Snapshot {
  if (!s) return s
  const { status, recipientId, deliveredById: _deliveredBy, outcome, endDate, ...rest } = s
  const out: Record<string, unknown> = { ...rest }
  if (typeof status === 'string') out.estado = DISC_STATUS_API_LABEL[status as keyof typeof DISC_STATUS_API_LABEL] ?? status
  if (typeof recipientId === 'string') out['entregado a'] = names[recipientId] ?? 'Usuario no disponible'
  if (typeof outcome === 'string') out.resultado = RETURN_OUTCOME_LABEL[outcome as ReturnOutcome] ?? outcome
  if (typeof endDate === 'string') out['fecha final'] = fdate(endDate)
  return out
}

const PRODUCT_FIELD_LABEL: Record<string, string> = {
  name: 'nombre',
  description: 'descripción',
  note: 'nota',
  facts: 'detalles',
  active: 'se ofrece',
  price: 'precio',
}

/** Una versión de producto: cada campo dice de qué público es («precio (Doctor)»), y un precio nulo es «A cotizar». */
function withProduct(s: Snapshot): Snapshot {
  // Datos comunes: la bitácora trae solo los que cambiaron.
  if (typeof s?.category === 'string' || (s && 'aestheticLevel' in s)) {
    const { category, aestheticLevel, ...rest } = s
    return {
      ...(category === undefined ? {} : { categoría: PRODUCT_CATEGORY_LABEL[category as ProductCategoryApi] ?? category }),
      ...(aestheticLevel === undefined ? {} : { estrellas: aestheticLevel }),
      ...rest,
    }
  }
  if (typeof s?.hasPhoto === 'boolean') return { 'tiene foto': s.hasPhoto ? 'Sí' : 'No' }
  if (typeof s?.audience !== 'string') return s
  const { audience, ...rest } = s
  const read = (field: string, v: unknown) => {
    if (field === 'price') return auditedPrice(v)
    if (Array.isArray(v)) return v.join(', ')
    return typeof v === 'boolean' ? (v ? 'Sí' : 'No') : v
  }
  return Object.fromEntries(Object.entries(rest).map(([f, v]) => [`${PRODUCT_FIELD_LABEL[f] ?? f} (${audienceLabel(audience)})`, read(f, v)]))
}

/** «Aceptada por el cliente ($900.000)», el valor solo, o que todavía no tiene. */
function quoteText({ quote, answer }: NonNullable<Snapshot>): string {
  const value = typeof quote === 'number' ? formatPrice(quote) : 'Sin valor'
  return answer ? `${QUOTE_ANSWER_LABEL[answer as QuoteAnswerApi]} (${value})` : value
}

/** «$150.000 · Transferencia · 26 dic 2026 · Nequi». */
const paymentText = (s: NonNullable<Snapshot>) =>
  `${formatPrice(s.payment as number)} · ${paymentDetail(s as unknown as Pick<PaymentApi, 'method' | 'paidOn' | 'reference'>)}`

/** Trabajo (con su cobro), abono, descuento, técnico y cliente de una orden: su ficha se dice en palabras, no con el código interno. */
function withOrder(s: Snapshot): Snapshot {
  if (s && typeof s.work === 'string') {
    // La cantidad dice de qué trabajo es: como el trabajo no cambió, no saldría en la entrada.
    if ('quote' in s) return { [`cotización de «${s.work}»`]: quoteText(s) }
    if ('units' in s) return { [`cantidad de «${s.work}»`]: s.units }
    if ('price' in s) return { [`precio de «${s.work}»`]: typeof s.price === 'number' ? formatPrice(s.price) : 'Sin precio' }
    return { trabajo: s.work, ...(typeof s.unitPrice === 'number' && { precio: formatPrice(s.unitPrice) }) }
  }
  if (s && 'receipt' in s) return { comprobante: s.receipt }
  if (s && typeof s.payment === 'number') return { abono: paymentText(s) }
  if (s && 'discount' in s) return { descuento: typeof s.discount === 'number' ? formatPrice(s.discount) : 'Sin descuento' }
  if (s && 'technician' in s) return { técnico: s.technician ?? 'Sin asignar' }
  if (!s || !('clientId' in s)) return s
  const { clientId, client, ...rest } = s
  return { ...rest, cliente: client, ficha: clientId ? 'Unida' : 'Sin unir' }
}

const CLIENT_FIELD_LABEL: Record<string, string> = { name: 'nombre', type: 'tipo', rethus: 'ReTHUS', clinic: 'clínica', phone: 'celular', email: 'correo' }

/** Ficha de cliente: campos y tipo en palabras. */
function withClient(s: Snapshot): Snapshot {
  if (!s) return s
  const { type, active, ...rest } = s
  return {
    ...Object.fromEntries(Object.entries(rest).map(([f, v]) => [CLIENT_FIELD_LABEL[f] ?? f, v])),
    ...(type === undefined ? {} : { tipo: CLIENT_TYPE_LABEL[type as ClientTypeApi] ?? type }),
    ...(active === undefined ? {} : { activo: active ? 'Sí' : 'No' }),
  }
}

/** Qué cambió entre el antes y el después de una entrada: solo los campos distintos (en una creación, todo lo nuevo). */
export function auditChanges(entry: { entity?: string; before: Snapshot; after: Snapshot }, names: UserNames = {}): AuditChange[] {
  const read = (s: Snapshot) =>
    entry.entity === 'Client' ? withClient(s) : withOrder(withProduct(withDiscMovement(withHistoricalDisc(withDiscrepancy(withDiscNumber(s))), names)))
  const before = read(entry.before)
  const after = read(entry.after)
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])]
  return fields
    .map((field) => ({ field: field === 'minStock' ? 'stock mínimo' : field, before: plain(before?.[field] ?? null), after: plain(after?.[field] ?? null) }))
    .filter((c) => c.before !== c.after)
}
