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
  /** Mínimo propio de la referencia; `null` si usa el general. */
  minStock: number | null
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
  intakes: () => [...inventoryKeys.all, 'intakes'] as const,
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
export function useStockQuery(filter: StockFilter = {}) {
  return useQuery({ queryKey: inventoryKeys.stock(filter), queryFn: () => fetchStock(filter) })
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

export const fetchSuppliers = (): Promise<CatalogOption[]> =>
  api.unwrap<CatalogOption[]>(api.client.GET('/api/inventory/catalogs/{kind}', { params: { path: { kind: 'suppliers' } } }) as never)

export const createIntake = (body: CreateIntakeBody): Promise<IntakeView> =>
  api.unwrap<IntakeView>(api.client.POST('/api/inventory/intakes', { body }) as never)

/** Ingresos, el más reciente primero (solo ADMIN). */
export const useIntakesQuery = () => useQuery({ queryKey: inventoryKeys.intakes(), queryFn: fetchIntakes })

/** Referencias activas para elegir en un ingreso. */
export const useReferencesQuery = () => useQuery({ queryKey: inventoryKeys.references(), queryFn: fetchReferences })

/** Proveedores ya registrados, para sugerirlos al escribir. */
export const useSuppliersQuery = () => useQuery({ queryKey: inventoryKeys.suppliers(), queryFn: fetchSuppliers })

/** Registra un ingreso; al terminar refresca todo inventario (existencias, ingresos y proveedores). */
export function useCreateIntake() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createIntake,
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
