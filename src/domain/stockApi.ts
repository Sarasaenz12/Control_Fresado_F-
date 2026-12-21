// ===== Existencias por referencia contra el servidor: filtros, tamaños y orden (puro) =====
// El servidor filtra por material, color y tamaño (diámetro y altura); aquí se arma esa consulta, se ofrecen los
// tamaños que existen y se aplica la búsqueda de la página. La lista de reposición va de menos a más existencias.
import { normalizeQuery } from './discs'

export interface StockApiFilter {
  materialId: string
  colorId: string
  /** Tamaño elegido como `98×18` (diámetro × altura, mm); vacío = todos. */
  size: string
}

export const EMPTY_STOCK_FILTER: StockApiFilter = { materialId: '', colorId: '', size: '' }

/** Consulta de `GET /api/inventory/stock`: solo lo elegido; `onlyLow` para la lista de reposición. */
export function stockQuery(f: StockApiFilter, onlyLow: boolean) {
  const [diameter, height] = f.size ? f.size.split('×').map(Number) : []
  return {
    ...(f.materialId && { materialId: f.materialId }),
    ...(f.colorId && { colorId: f.colorId }),
    ...(f.size && { diameter, height }),
    ...(onlyLow && { onlyLow: true }),
  }
}

/** Los tamaños de las referencias, sin repetir, del más chico al más grande. */
export function sizeOptions(refs: { diameter: number; height: number }[]) {
  const unique = new Map(refs.map((r) => [`${r.diameter}×${r.height}`, r]))
  return [...unique.values()]
    .sort((a, b) => a.diameter - b.diameter || a.height - b.height)
    .map((r) => ({ value: `${r.diameter}×${r.height}`, label: `${r.diameter} × ${r.height} mm` }))
}

type StockLike = { name: string; material: string; brand: string; discType: string; available: number }

/** Filas que se ven: la búsqueda de la página y, en reposición, de menos a más existencias. */
export function visibleStock<T extends StockLike>(rows: T[], q: string, restock: boolean): T[] {
  const t = normalizeQuery(q)
  const found = t ? rows.filter((r) => normalizeQuery(`${r.name} ${r.material} ${r.brand} ${r.discType}`).includes(t)) : rows
  return restock ? [...found].sort((a, b) => a.available - b.available || a.name.localeCompare(b.name, 'es', { numeric: true })) : found
}
