// ===== Modelo de datos centralizado =====

export type ID = string

export interface CatalogItem {
  id: ID
  name: string
  active: boolean
}
export interface ProcedureType extends CatalogItem {
  requiresMilling: boolean
  defaultMaterial?: ID
}

/** Diámetro del disco (p. ej. 98 mm). */
export interface Diameter extends CatalogItem {
  mm: number
}
/** Altura / espesor del disco. */
export interface Thickness extends CatalogItem {
  mm?: number
}
/** Referencia comercial: combinación de material, marca, tipo, diámetro, altura y color. */
export interface DiscReference extends CatalogItem {
  material: ID
  brand: ID
  type: ID
  diameter: ID
  thickness: ID
  color: ID
  /** Código comercial original (opcional). */
  code?: string
  /** Stock mínimo propio de la referencia; si no se indica, aplica el mínimo general. */
  minStock?: number
}

export interface Catalogs {
  procedures: ProcedureType[]
  materials: CatalogItem[]
  brands: CatalogItem[]
  colors: CatalogItem[]
  thicknesses: Thickness[]
  areas: CatalogItem[]
  reasons: CatalogItem[]
  discTypes: CatalogItem[]
  diameters: Diameter[]
  references: DiscReference[]
  /** Proveedores de discos (opcional al registrar un ingreso). */
  suppliers: CatalogItem[]
  /** Ubicaciones físicas de los discos recibidos. */
  locations: CatalogItem[]
  retireReasons: CatalogItem[]
}
export type CatalogKey = keyof Catalogs

export interface Client {
  id: ID
  name: string
  clinic: string
  area: ID
}
export interface Patient {
  id: ID
  name: string
}

/** Estado del disco físico. «Eliminado» es un estado físico, no un borrado del registro. */
export type DiscStatus = 'disponible' | 'en_uso' | 'retirado' | 'eliminado'
/** ingreso: entró por un ingreso registrado · historico: ingreso original no documentado · manual: creado durante una verificación */
export type DiscOrigin = 'ingreso' | 'historico' | 'manual'

/**
 * Disco físico (una sola entidad para inventario y fresados).
 * `id` es el identificador interno estable; `number` es el número de fresado que usa Edgar (asignable después).
 */
export interface Disc {
  id: ID
  number?: string
  material: ID
  brand: ID
  color: ID
  thickness: ID
  /** Área a la que se entregó ('' mientras está en inventario). */
  area: ID
  reference?: ID
  type?: ID
  diameter?: ID
  status: DiscStatus
  origin: DiscOrigin
  /** Proveedor del ingreso (catálogo de proveedores). */
  supplier?: ID
  /** Factura de compra del ingreso y ubicación física. */
  invoiceId?: ID
  location?: ID
  receivedAt?: string
  deliveredAt?: string
  deliveredTo?: string
  finishedAt?: string
  retireReason?: ID
  finalNotes?: string
  notes?: string
  createdAt: string
}

/** Ingreso de compra (factura) con una o varias referencias. */
export interface PurchaseInvoice {
  id: ID
  number?: string
  supplier?: string
  date: string
  location?: ID
  notes?: string
  document?: string
  lines: { reference: ID; qty: number }[]
  unitIds: ID[]
  createdAt: string
  source: 'app' | 'importacion'
}

export type MovementType = 'ingreso' | 'entrega' | 'asignacion' | 'devolucion' | 'correccion' | 'importacion'
export interface MovementCorrection {
  at: string
  reason: string
  before: string
  after: string
}
export interface InventoryMovement {
  id: ID
  /** Momento del registro en el aplicativo */
  at: string
  /** Fecha efectiva del movimiento (aaaa-mm-dd) */
  date: string
  type: MovementType
  discIds: ID[]
  reference?: ID
  qty: number
  by: string
  fromStatus?: DiscStatus | null
  toStatus?: DiscStatus
  notes?: string
  supplier?: ID
  invoiceId?: ID
  recipient?: string
  area?: ID
  number?: string
  reason?: string
  /** Para movimientos de corrección: movimiento corregido */
  correctsId?: ID
  corrections?: MovementCorrection[]
}

export type PaymentStatus = 'pendiente' | 'parcial' | 'pagada'
export type VerificationStatus = 'pendiente' | 'parcial' | 'discrepancias' | 'completa' | 'no_requiere'
export type AuthStatus = 'autorizado' | 'pendiente_cotizacion' | 'rechazado'
export type OrderOrigin = 'sheets' | 'pdf' | 'manual'
export type LineStatus = 'pendiente' | 'verificado' | 'discrepancia' | 'pendiente_cotizacion' | 'rechazado' | 'no_requiere'

export interface OrderLine {
  id: ID
  procedure: ID
  requested: number
  authorized: number
  authStatus: AuthStatus
  material?: ID
  teeth?: string
  notes?: string
}

export interface OrderDocument {
  id: ID
  name: string
  kind: 'pdf' | 'foto'
  source: string
  receivedAt: string
}

export interface Order {
  id: ID // número único 00028
  createdAt: string
  patient: ID
  client: ID
  origin: OrderOrigin
  payment: PaymentStatus
  lines: OrderLine[]
  documents: OrderDocument[]
  notes?: string
  pendingSync?: boolean
}

/** Registro de fresado (una fila por disco). Unidades válidas para completar la orden. */
export interface MillingRecord {
  id: ID
  orderId: ID | null // null = histórico sin orden digital
  lineId: ID | null
  procedure: ID
  discId: ID
  qty: number
  registeredAt: string
  milledAt?: string
  notes?: string
  source: 'app' | 'historico'
  historicSource?: string
  voided?: { at: string; reason: string }
  pendingSync?: boolean
  /** Verificación a la que pertenece (agrupa varias filas de disco) */
  batch?: ID
}

/** Reproceso: unidades físicas adicionales que NO suman unidades válidas. */
export interface Reprocess {
  id: ID
  orderId: ID
  lineId: ID
  originalRecordId?: ID
  originalDiscId?: ID
  discId: ID
  qty: number
  reason: ID
  date: string
  notes?: string
  result: 'valido' | 'no_valido' | 'pendiente'
  /** ¿Se autorizó el fresado de este reproceso? (sí / no) */
  millingAuthorized?: boolean
  voided?: { at: string; reason: string }
  pendingSync?: boolean
}

export type DiscrepancyType = 'faltante' | 'excedente' | 'informacion' | 'manual'
export interface Discrepancy {
  id: ID
  orderId: ID
  lineId: ID
  type: DiscrepancyType
  authorized: number
  milled: number
  detectedAt: string
  notes?: string
  status: 'abierta' | 'resuelta'
  resolvedAt?: string
  resolution?: string
  auto: boolean
}

export type AuditType =
  | 'orden_creada'
  | 'sincronizacion'
  | 'pago'
  | 'autorizacion'
  | 'verificacion'
  | 'discrepancia'
  | 'reproceso'
  | 'correccion'
  | 'eliminacion'
  | 'disco'
  | 'importacion'
  | 'documento'
  | 'catalogo'
  | 'conflicto'
  | 'inventario'
export interface AuditEvent {
  id: ID
  at: string
  type: AuditType
  title: string
  detail?: string
  orderId?: ID
  discId?: ID
  reason?: string
  before?: string
  after?: string
}

export type ReviewIssue =
  'ilegible' | 'baja_calidad' | 'sin_numero' | 'incompleta' | 'duplicada' | 'proc_desconocido' | 'diferencia_sheets' | 'autorizacion_ambigua'
export interface ExtractedLine {
  procedure?: ID
  raw: string
  qty?: number
  authStatus?: AuthStatus
  material?: ID
}
export interface ReviewDoc {
  id: ID
  fileName: string
  kind: 'pdf' | 'foto'
  receivedAt: string
  source: string
  issue: ReviewIssue
  issueDetail: string
  extracted: { orderId?: string; patient?: string; client?: ID; date?: string; payment?: PaymentStatus; lines: ExtractedLine[] }
  sheetsData?: { orderId: string; payment: PaymentStatus; summary: string }
  quality: number // 0-100 calidad de lectura simulada
  status: 'pendiente' | 'asociado' | 'creado' | 'descartado'
  resolvedAt?: string
  resultOrderId?: string
}

/** Evento simulado pendiente en Google Sheets / Apps Script */
export type RemoteEvent =
  | { id: ID; kind: 'nueva_orden'; order: Order; failOnce?: boolean; failed?: boolean }
  | { id: ID; kind: 'pago'; orderId: ID; payment: PaymentStatus }
  | { id: ID; kind: 'cotizacion'; orderId: ID; lineId: ID; authorized: number }
  | { id: ID; kind: 'autorizacion_ambigua'; orderId: ID; text: string }
  | { id: ID; kind: 'repetida'; orderId: ID }

export interface SyncRun {
  id: ID
  at: string
  newOrders: string[]
  updated: string[]
  documents: number
  review: number
  errors: { id: ID; message: string; eventId: ID; resolved?: boolean }[]
  manual: boolean
}

export interface Conflict {
  id: ID
  orderId: ID
  field: string
  local: string
  remote: string
  createdAt: string
  status: 'abierto' | 'resuelto'
  choice?: 'local' | 'remoto'
}

export type Metric =
  | 'physical'
  | 'valid'
  | 'discs'
  | 'orders'
  | 'discrepancies'
  | 'reprocesses'
  | 'stock'
  | 'intakes'
  | 'outputs'
  | 'retired'
  | 'usage_days'
  | 'low_refs'
  | 'out_refs'
  | 'units_per_disc'
export type Dimension =
  'fecha' | 'procedimiento' | 'material' | 'marca' | 'color' | 'espesor' | 'area' | 'cliente' | 'disco' | 'estado' | 'motivo' | 'referencia' | 'tipo'
export type ChartType = 'bar' | 'hbar' | 'line' | 'pie' | 'donut' | 'area' | 'table'
export type Granularity = 'dia' | 'semana' | 'mes' | 'anio'

export interface Filters {
  from?: string
  to?: string
  area?: ID
  material?: ID
  procedure?: ID
  brand?: ID
  color?: ID
  thickness?: ID
  client?: ID
  disc?: ID
  status?: VerificationStatus
  reference?: ID
  dtype?: ID
}

export interface ChartConfig {
  id: ID
  name: string
  metric: Metric
  dimension: Dimension
  type: ChartType
  granularity: Granularity
  /** Desglose opcional en series (segunda agrupación). */
  series?: Dimension
  filters: Filters
  onDashboard: boolean
  createdAt: string
  updatedAt: string
}

export interface Settings {
  dateFormat: 'dd/mm/aaaa' | 'aaaa-mm-dd' | 'dd mmm aaaa'
  density: 'comoda' | 'compacta'
  sidebarCollapsed: boolean
  sync: { sheetsUrl: string; scriptUrl: string; mailbox: string; startDate: string; connected: { sheets: boolean; script: boolean; mail: boolean } }
  profile: { name: string; email: string; role: string }
  demo: { conflictOnReconnect: boolean }
  lastBackup: string
  /** minStock: stock mínimo general por referencia (se puede personalizar en cada referencia). */
  inventory: { defaultRecipient: string; defaultArea: ID; minStock: number }
  /** Reporte mensual: unidad de conteo de la columna «Fresado» (sin definir hasta confirmarla). */
  monthlyReport: { millingUnit?: 'physical' | 'valid' | 'records' }
}

export interface ImportBatch {
  id: ID
  at: string
  source: string
  fileName: string
  found: number
  valid: number
  duplicates: number
  incomplete: number
  imported: number
  review: number
}

export interface AppState {
  version: number
  catalogs: Catalogs
  clients: Client[]
  patients: Patient[]
  discs: Disc[]
  /** Heredado (v4): se conserva sin mostrarse. */
  invoices: PurchaseInvoice[]
  movements: InventoryMovement[]
  orders: Order[]
  records: MillingRecord[]
  reprocesses: Reprocess[]
  discrepancies: Discrepancy[]
  audit: AuditEvent[]
  reviewDocs: ReviewDoc[]
  remote: RemoteEvent[]
  syncRuns: SyncRun[]
  lastSync: string
  charts: ChartConfig[]
  settings: Settings
  imports: ImportBatch[]
  conflicts: Conflict[]
  pendingOps: number
}
