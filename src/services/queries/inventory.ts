// ===== Inventario: consultas al servidor =====
// El OpenAPI del backend aún no declara los cuerpos de respuesta: los tipos de abajo reflejan lo que devuelve
// `GET /api/inventory/stock` (ver StockRow en el backend). Cuando el contrato los documente, se reemplazan por los generados.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { MovementType } from '../../domain/movementsView'

/** Existencias de una referencia, tal como las calcula el servidor. */
export interface StockRow {
  referenceId: string
  /** Medida corta: `98×18 A2`. */
  name: string
  material: string
  brand: string
  discType: string
  available: number
  inUse: number
  retired: number
  /** El que vale: el propio de la referencia o el general; `null` si no hay ninguno. */
  minStock: number | null
  /** El mínimo es el general, no uno propio. */
  usesGeneralMin: boolean
  lowStock: boolean
}

export interface StockFilter {
  materialId?: string
  colorId?: string
  diameter?: number
  height?: number
  onlyLow?: boolean
}

/** Claves de caché del módulo: todo lo de inventario cuelga de `['inventory']` para invalidarlo junto. */
export const inventoryKeys = {
  all: ['inventory'] as const,
  stock: (filter: StockFilter = {}) => [...inventoryKeys.all, 'stock', filter] as const,
  minStock: () => [...inventoryKeys.all, 'min-stock'] as const,
  intakes: () => [...inventoryKeys.all, 'intakes'] as const,
  intake: (id: string) => [...inventoryKeys.all, 'intakes', id] as const,
  references: () => [...inventoryKeys.all, 'references'] as const,
  suppliers: () => [...inventoryKeys.all, 'suppliers'] as const,
  movements: (period: MovementsPeriod) => [...inventoryKeys.all, 'movements', period] as const,
}

export async function fetchStock(filter: StockFilter = {}): Promise<StockRow[]> {
  const { onlyLow, ...rest } = filter
  const query = { ...rest, ...(onlyLow === undefined ? {} : { onlyLow: onlyLow ? ('true' as const) : ('false' as const) }) }
  return api.unwrap<StockRow[]>(api.client.GET('/api/inventory/stock', { params: { query } }) as never)
}

/** Existencias por referencia (solo ADMIN en el servidor). */
export function useStockQuery(filter: StockFilter = {}, enabled = true) {
  return useQuery({ queryKey: inventoryKeys.stock(filter), queryFn: () => fetchStock(filter), enabled })
}

/** Mínimo general; `null` si Camila no lo ha definido. */
export const fetchGeneralMinStock = (): Promise<{ minStock: number | null }> =>
  api.unwrap<{ minStock: number | null }>(api.client.GET('/api/inventory/stock/minimum') as never)

export const useGeneralMinStockQuery = () => useQuery({ queryKey: inventoryKeys.minStock(), queryFn: fetchGeneralMinStock })

export const setGeneralMinStock = (minStock: number | null): Promise<{ minStock: number | null }> =>
  api.unwrap<{ minStock: number | null }>(api.client.PUT('/api/inventory/stock/minimum', { body: { minStock } } as never) as never)

/** Cambia el mínimo general; los avisos de existencias se recalculan. */
export function useSetGeneralMinStock() {
  const client = useQueryClient()
  return useMutation({ mutationFn: setGeneralMinStock, onSuccess: () => client.invalidateQueries({ queryKey: inventoryKeys.all }) })
}

// ---------- Ingresos ----------

/** Ingreso en la lista (sin líneas), tal como lo devuelve `GET /api/inventory/intakes`. */
export interface IntakeSummary {
  id: string
  supplier: string
  invoiceNumber: string
  /** Día de la compra, `AAAA-MM-DD`. */
  date: string
  /** Unidades (discos) del ingreso. */
  total: number
}

export interface IntakeView extends IntakeSummary {
  items: { referenceId: string; name: string; quantity: number }[]
  attachment: { name: string; mimeType: string; size: number } | null
}

/** Referencia del inventario (`GET /api/inventory/references`). */
export interface ReferenceOption {
  id: string
  /** Medida corta: `98×18 A2`. */
  name: string
  /** Tamaño en milímetros (para ofrecer los tamaños que existen al filtrar existencias). */
  diameter: number
  height: number
  material: string
  brand: string
  discType: string
  color: string
  minStock: number | null
  code: string | null
  active: boolean
}

/** Opción de un catálogo (`GET /api/inventory/catalogs/{kind}`). */
export interface CatalogOption {
  id: string
  name: string
  active: boolean
}

export interface CreateIntakeBody {
  supplier: string
  invoiceNumber: string
  date: string
  items: { referenceId: string; quantity: number }[]
}

export const fetchIntakes = (): Promise<IntakeSummary[]> => api.unwrap<IntakeSummary[]>(api.client.GET('/api/inventory/intakes') as never)

export const fetchReferences = (): Promise<ReferenceOption[]> => api.unwrap<ReferenceOption[]>(api.client.GET('/api/inventory/references') as never)

/** Una sola, aunque esté desactivada: un disco viejo puede ser de ella. */
export const fetchReference = (id: string): Promise<ReferenceOption> =>
  api.unwrap<ReferenceOption>(api.client.GET('/api/inventory/references/{id}', { params: { path: { id } } }) as never)

export const useReferenceQuery = (id: string) => useQuery({ queryKey: [...inventoryKeys.references(), id], queryFn: () => fetchReference(id) })

export const fetchSuppliers = (): Promise<CatalogOption[]> =>
  api.unwrap<CatalogOption[]>(api.client.GET('/api/inventory/catalogs/{kind}', { params: { path: { kind: 'suppliers' } } }) as never)

export const createIntake = (body: CreateIntakeBody): Promise<IntakeView> =>
  api.unwrap<IntakeView>(api.client.POST('/api/inventory/intakes', { body }) as never)

export type IntakeAttachment = NonNullable<IntakeView['attachment']>

const attachmentPath = (id: string) => `/api/inventory/intakes/${encodeURIComponent(id)}/attachment`

export const fetchIntake = (id: string): Promise<IntakeView> =>
  api.unwrap<IntakeView>(api.client.GET('/api/inventory/intakes/{id}' as never, { params: { path: { id } } } as never) as never)

/** Sube o reemplaza el documento de la factura (campo «file»), informando el avance. */
export function uploadIntakeAttachment(id: string, file: File, onProgress?: (percent: number) => void): Promise<IntakeAttachment> {
  const form = new FormData()
  form.append('file', file)
  return api.upload<IntakeAttachment>('PUT', attachmentPath(id), form, onProgress)
}

export const downloadIntakeAttachment = (id: string): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET('/api/inventory/intakes/{id}/attachment' as never, { params: { path: { id } }, parseAs: 'blob' } as never) as never)

export const removeIntakeAttachment = (id: string): Promise<void> =>
  api.unwrap<void>(api.client.DELETE('/api/inventory/intakes/{id}/attachment' as never, { params: { path: { id } } } as never) as never)

/** Un ingreso con sus líneas y su documento; solo se pide cuando hay uno abierto. */
export const useIntakeQuery = (id: string | null) => useQuery({ queryKey: inventoryKeys.intake(id ?? ''), queryFn: () => fetchIntake(id!), enabled: !!id })

/** Subir y quitar el documento; al terminar se vuelve a leer el ingreso. */
export function useIntakeAttachment(id: string) {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: inventoryKeys.intake(id) })
  return {
    upload: useMutation({
      mutationFn: ({ file, onProgress }: { file: File; onProgress?: (percent: number) => void }) => uploadIntakeAttachment(id, file, onProgress),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: () => removeIntakeAttachment(id), onSuccess }),
  }
}

/** Ingresos, el más reciente primero (solo ADMIN). */
export const useIntakesQuery = () => useQuery({ queryKey: inventoryKeys.intakes(), queryFn: fetchIntakes })

/** Referencias activas para elegir en un ingreso. */
export const useReferencesQuery = () => useQuery({ queryKey: inventoryKeys.references(), queryFn: fetchReferences })

/** Proveedores ya registrados, para sugerirlos al escribir. */
export const useSuppliersQuery = (enabled = true) => useQuery({ queryKey: inventoryKeys.suppliers(), queryFn: fetchSuppliers, enabled })

/** Registra un ingreso; al terminar refresca todo inventario (existencias, ingresos y proveedores). */
/** Ingreso registrado. `attachmentError`: el ingreso quedó, pero su factura no se pudo subir. */
export interface CreatedIntake {
  intake: IntakeView
  attachmentError?: unknown
}

/**
 * Registra el ingreso y luego sube su factura, si la hay. Un fallo al subirla no deshace el ingreso: repetirlo daría
 * «factura duplicada», así que se avisa y se adjunta después desde el ingreso.
 */
export async function createIntakeWithInvoice({ body, file }: { body: Parameters<typeof createIntake>[0]; file: File | null }): Promise<CreatedIntake> {
  const intake = await createIntake(body)
  if (!file) return { intake }
  try {
    await uploadIntakeAttachment(intake.id, file)
    return { intake }
  } catch (attachmentError) {
    return { intake, attachmentError }
  }
}

export function useCreateIntake() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createIntakeWithInvoice,
    onSuccess: () => client.invalidateQueries({ queryKey: inventoryKeys.all }),
  })
}

// ---------- Movimientos ----------

export interface MovementsPeriod {
  from: string
  to: string
}

/** Un movimiento del reporte `GET /api/reports/inventory/movements`. */
export interface MovementItem {
  date: string
  type: MovementType
  /** Nulo en un ingreso (los discos aún no tienen número). */
  discNumber: string | null
  reference: string
  material: string
  /** La cantidad del ingreso; 1 en una entrega o devolución. */
  quantity: number
  /** Ingreso: proveedor y factura · entrega: quién recibe · devolución: resultado. */
  detail: string
}

export interface MovementsReport {
  total: number
  /** Discos por tipo de movimiento. */
  byType: Record<MovementType, number>
  /** En orden cronológico. */
  items: MovementItem[]
}

export const fetchMovements = (period: MovementsPeriod): Promise<MovementsReport> =>
  api.unwrap<MovementsReport>(api.client.GET('/api/reports/inventory/movements', { params: { query: period } } as never) as never)

/** Ingresos, entregas y devoluciones del periodo (solo ADMIN). */
export const useMovementsQuery = (period: MovementsPeriod) => useQuery({ queryKey: inventoryKeys.movements(period), queryFn: () => fetchMovements(period) })
