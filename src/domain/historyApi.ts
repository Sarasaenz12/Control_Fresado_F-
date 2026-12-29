// ===== Historial y auditoría leídos del servidor (puro) =====
// La bitácora del backend (`GET /api/audit`) es de solo lectura: aquí solo se arma la consulta y se traduce cada
// entrada a algo legible (acción, registro, quién y qué cambió). Nada se edita ni se borra desde esta pantalla.
import { CLIENT_TYPE_LABEL, type ClientTypeApi } from './clientsApi'
import { PAYMENT_METHOD_LABEL, paymentDetail, type PaymentApi, type PaymentMethodApi } from './paymentsApi'
import { QUOTE_ANSWER_LABEL, type QuoteAnswerApi } from './quoteApi'
import {
  PRODUCT_CATEGORY_LABEL,
  PRODUCT_QUESTIONS_LABEL,
  audienceLabel,
  auditedPrice,
  formatPrice,
  type ProductCategoryApi,
  type ProductQuestionsApi,
} from './productsApi'
import { formatDiscNumber, type DiscSeries } from './deliveryDraft'
import { differenceText } from './verificationApi'
import { DISC_STATUS_API_LABEL } from './discsApi'
import { AREA_LABEL, PAYMENT_LABEL, PRIORITY_LABEL, type OrderAreaApi, type OrderPriorityApi, type PaymentStatusApi } from './orderListApi'
import { AUTHORIZATION_LABEL, type AuthorizationApi } from './orderDetailApi'
import { DOCUMENT_KIND_LABEL, REVIEW_REASON_LABEL, type DocumentKindApi, type ReviewReasonApi } from './reviewDocsApi'
import { ROLE_LABEL, type RoleApi } from './usersApi'
import { STATE_LABEL, type ProductionStateApi } from './productionBoardApi'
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
  ORDER_RECEIPT_SENT: 'El cliente subió un comprobante',
  ORDER_RECEIPT_REJECTED: 'El comprobante del cliente no sirvió',
  ORDER_REQUEST_UPDATED: 'Paciente, pago u observaciones cambiados',
  ORDER_FILE_ADDED: 'Archivo subido a la orden',
  ORDER_FILE_REMOVED: 'Archivo quitado de la orden',
  ORDER_INVOICE_ISSUED: 'Factura sacada',
  ORDER_CLIENT_CHANGED: 'Orden unida a un cliente',
  CLIENT_CREATED: 'Cliente agregado',
  CLIENT_UPDATED: 'Cliente editado',
  PRODUCT_CREATED: 'Producto creado',
  PRODUCT_UPDATED: 'Producto editado',
  PRODUCT_VERSION_SAVED: 'Textos del producto cambiados',
  PRODUCT_PRICE_CHANGED: 'Precio cambiado',
  PRODUCT_PHOTO_CHANGED: 'Foto del producto cambiada',
  LAB_PROFILE_UPDATED: 'Datos de los papeles cambiados',
  LAB_LOGO_CHANGED: 'Logo de los papeles cambiado',
  LAB_TRANSFER_QR_CHANGED: 'Código QR para transferir cambiado',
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
  OrderDocument: 'Documento',
  Verification: 'Verificación',
  Reprocess: 'Reproceso',
  User: 'Usuario',
  Product: 'Producto',
  Client: 'Cliente',
  LabProfile: 'Papeles',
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
  summary: 'frase de la tarjeta',
  description: 'descripción',
  note: 'nota',
  facts: 'detalles',
  active: 'se ofrece',
  price: 'precio',
}

/** Una versión de producto: cada campo dice de qué público es («precio (Doctor)»), y un precio nulo es «A cotizar». */
function withProduct(s: Snapshot): Snapshot {
  // Datos comunes: la bitácora trae solo los que cambiaron.
  if (typeof s?.category === 'string' || (s && ('aestheticLevel' in s || 'questions' in s))) {
    const { category, questions, aestheticLevel, position, ...rest } = s
    return {
      ...(category === undefined ? {} : { categoría: PRODUCT_CATEGORY_LABEL[category as ProductCategoryApi] ?? category }),
      ...(questions === undefined ? {} : { 'qué se pregunta': PRODUCT_QUESTIONS_LABEL[questions as ProductQuestionsApi] ?? questions }),
      ...(aestheticLevel === undefined ? {} : { estrellas: aestheticLevel }),
      ...(position == null ? {} : { 'lugar en el catálogo': position }),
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
function quoteText({ quote, answer, origin }: NonNullable<Snapshot>): string {
  const value = typeof quote === 'number' ? formatPrice(quote) : 'Sin valor'
  if (!answer) return value
  const by = origin === 'CATALOG' ? ' desde el catálogo' : ''
  return `${QUOTE_ANSWER_LABEL[answer as QuoteAnswerApi]}${by} (${value})`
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
  if (s && typeof s.version === 'number') return { factura: `Versión ${s.version} · ${formatPrice(s.total as number)}` }
  if (s && typeof s.file === 'number') return { archivo: `Archivo ${s.file}` }
  if (s && 'receipt' in s) return { comprobante: s.receipt }
  if (s && typeof s.payment === 'number') return { abono: paymentText(s) }
  if (s && 'discount' in s) return { descuento: typeof s.discount === 'number' ? formatPrice(s.discount) : 'Sin descuento' }
  if (s && 'technician' in s) return { técnico: s.technician ?? 'Sin asignar' }
  if (!s || !('clientId' in s)) return s
  const { clientId, client, ...rest } = s
  return { ...rest, cliente: client, ficha: clientId ? 'Unida' : 'Sin unir' }
}

const CLIENT_FIELD_LABEL: Record<string, string> = {
  code: 'código',
  name: 'nombre',
  type: 'tipo',
  rethus: 'ReTHUS',
  address: 'dirección',
  clinic: 'clínica',
  phone: 'celular',
  email: 'correo',
}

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

/** Lo que hace falta para leer una entrada que apunta a otros registros. */
export interface AuditRefs {
  /** La orden de la entrada, con el nombre de cada uno de sus trabajos. */
  order?: { number: string; works: Record<string, string> }
  discs?: Record<string, string>
  suppliers?: Record<string, string>
  /** La referencia de disco creada: `98×18 A2 · Zirconio · Aidite · ST`. */
  reference?: string
  /** Qué decir si no se encuentra: «…» mientras carga, «No disponible» después. Nunca el código interno. */
  missing: string
}

/** Registros a los que apunta una entrada, para pedir solo lo necesario. */
export function auditTargets({ before, after }: { before: Snapshot; after: Snapshot }) {
  const s = { ...before, ...after }
  return { orderId: typeof s.orderId === 'string' ? s.orderId : null, disc: 'discId' in s, supplier: 'supplierId' in s, reference: 'materialId' in s }
}

const CATALOG_KIND_NAME: Record<string, string> = { MATERIAL: 'Material', BRAND: 'Marca', DISC_TYPE: 'Tipo de disco', COLOR: 'Color', SUPPLIER: 'Proveedor' }
const yesNo = (v: unknown) => (v ? 'Sí' : 'No')
/** Del paciente y las observaciones la bitácora solo dice si se escribieron o se quitaron. */
const writtenOrCleared = (v: unknown) => (v === 'CLEARED' ? 'Se quitó' : 'Se escribió o cambió')

/** Cómo se lee cada campo que por dentro es un código, un estado en inglés o verdadero/falso. */
const PLAIN_FIELD: Record<string, { label: string; read: (v: unknown, refs: AuditRefs) => unknown }> = {
  orderId: { label: 'orden', read: (_, r) => r.order?.number ?? r.missing },
  procedureId: { label: 'trabajo', read: (v, r) => r.order?.works[v as string] ?? r.missing },
  discId: { label: 'disco', read: (v, r) => r.discs?.[v as string] ?? r.missing },
  supplierId: { label: 'proveedor', read: (v, r) => r.suppliers?.[v as string] ?? r.missing },
  invoiceNumber: { label: 'factura', read: (v) => v },
  discs: { label: 'discos', read: (v) => v },
  pieces: { label: 'piezas', read: (v) => v },
  areaWarning: { label: 'disco de otra área', read: yesNo },
  reverted: { label: 'revertido', read: yesNo },
  missingInfo: { label: 'falta información', read: (v) => v || 'No' },
  patient: { label: 'paciente', read: writtenOrCleared },
  observations: { label: 'observaciones', read: writtenOrCleared },
  paymentMethod: { label: 'medio de pago', read: (v) => (v ? (PAYMENT_METHOD_LABEL[v as PaymentMethodApi] ?? v) : 'Sin definir') },
  cancelled: { label: 'cancelada', read: yesNo },
  authorization: { label: 'autorización', read: (v) => AUTHORIZATION_LABEL[v as AuthorizationApi] ?? v },
  state: { label: 'producción', read: (v) => STATE_LABEL[v as ProductionStateApi] ?? v },
  paymentStatus: { label: 'pago', read: (v) => PAYMENT_LABEL[v as PaymentStatusApi] ?? v },
  // Una referencia se crea con cuatro códigos (material, marca, tipo y color): su nombre los dice todos.
  materialId: { label: 'referencia', read: (_, r) => r.reference ?? r.missing },
  origin: { label: 'de dónde llegó', read: (v) => (v === 'CATALOG' ? 'Del catálogo' : v) },
  number: { label: 'número', read: (v) => v },
  name: { label: 'nombre', read: (v) => v },
  phone: { label: 'celular', read: (v) => v },
  address: { label: 'dirección', read: (v) => v },
  footerNote: { label: 'nota de la factura', read: (v) => v },
  transferKey: { label: 'llave para transferir', read: (v) => v },
  email: { label: 'correo', read: (v) => v },
  code: { label: 'código', read: (v) => v },
  date: { label: 'fecha', read: (v) => (typeof v === 'string' ? fdate(v.slice(0, 10)) : v) },
  diameter: { label: 'diámetro', read: (v) => v },
  height: { label: 'altura', read: (v) => v },
  minStock: { label: 'stock mínimo', read: (v) => v },
  size: { label: 'tamaño', read: (v) => (typeof v === 'number' ? `${Math.ceil(v / 1024)} KB` : v) },
  procedures: { label: 'trabajos', read: (v) => v },
  active: { label: 'activo', read: yesNo },
  passwordChanged: { label: 'contraseña cambiada', read: yesNo },
  area: { label: 'área', read: (v) => AREA_LABEL[v as OrderAreaApi] ?? v },
  priority: { label: 'prioridad', read: (v) => PRIORITY_LABEL[v as OrderPriorityApi] ?? v },
  role: { label: 'rol', read: (v) => ROLE_LABEL[v as RoleApi] ?? v },
  kind: { label: 'clase', read: (v) => DOCUMENT_KIND_LABEL[v as DocumentKindApi] ?? CATALOG_KIND_NAME[v as string] ?? v },
  reviewReason: { label: 'por revisar', read: (v) => REVIEW_REASON_LABEL[v as ReviewReasonApi] ?? v },
}

/** Códigos que no se listan: lo que dicen ya sale en otro campo de la misma entrada (la orden y el trabajo, o la referencia). */
const HIDDEN = ['originalVerificationId', 'brandId', 'discTypeId', 'colorId']

/** Los campos de `PLAIN_FIELD` en palabras. Un aviso que no se dio (`areaWarning: false`) tampoco se lista. */
function withPlainFields(s: Snapshot, refs: AuditRefs): Snapshot {
  if (!s) return s
  return Object.fromEntries(
    Object.entries(s)
      .filter(([f, v]) => !HIDDEN.includes(f) && !(f === 'areaWarning' && !v) && !(f === 'orderId' && v === null))
      .map(([f, v]) => (f in PLAIN_FIELD ? [PLAIN_FIELD[f].label, PLAIN_FIELD[f].read(v, refs)] : [f, v])),
  )
}

/** Qué cambió entre el antes y el después de una entrada: solo los campos distintos (en una creación, todo lo nuevo). */
export function auditChanges(
  entry: { entity?: string; before: Snapshot; after: Snapshot },
  names: UserNames = {},
  refs: AuditRefs = { missing: 'No disponible' },
): AuditChange[] {
  const read = (s: Snapshot) =>
    entry.entity === 'Client'
      ? withClient(s)
      : withPlainFields(withOrder(withProduct(withDiscMovement(withHistoricalDisc(withDiscrepancy(withDiscNumber(s))), names))), refs)
  const before = read(entry.before)
  const after = read(entry.after)
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])]
  return fields.map((field) => ({ field, before: plain(before?.[field] ?? null), after: plain(after?.[field] ?? null) })).filter((c) => c.before !== c.after)
}
