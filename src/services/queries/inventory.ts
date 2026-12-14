// ===== Inventario: consultas al servidor =====
// El OpenAPI del backend aún no declara los cuerpos de respuesta: los tipos de abajo reflejan lo que devuelve
// `GET /api/inventory/stock` (ver StockRow en el backend). Cuando el contrato los documente, se reemplazan por los generados.
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'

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
