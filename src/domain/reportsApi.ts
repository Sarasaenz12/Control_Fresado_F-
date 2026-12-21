// ===== Reportes del servidor (puro): cuáles hay, a qué ruta van, su periodo y su Excel =====
// Las cifras las calcula el servidor (un solo conteo de piezas válidas; inventario de ahora o del periodo).

export type ReportApiId = 'produccion' | 'area' | 'material' | 'procedimiento' | 'existencias' | 'en-uso' | 'movimientos' | 'tiempos' | 'compras'

interface ReportDef {
  id: ReportApiId
  label: string
  group: 'Producción' | 'Inventario'
  /** Ruta del reporte en el servidor; su Excel está en la misma con `/export`. */
  path: string
  /** ¿Se filtra por periodo? Existencias y discos en uso son lo de ahora. */
  period: boolean
}

const CONSOLIDATED = '/api/reports/consolidated'
const INVENTORY = '/api/reports/inventory'

export const REPORTS_API: ReportDef[] = [
  { id: 'produccion', label: 'Producción', group: 'Producción', path: CONSOLIDATED, period: true },
  { id: 'area', label: 'Por área', group: 'Producción', path: CONSOLIDATED, period: true },
  { id: 'material', label: 'Por material', group: 'Producción', path: CONSOLIDATED, period: true },
  { id: 'procedimiento', label: 'Por procedimiento', group: 'Producción', path: CONSOLIDATED, period: true },
  { id: 'existencias', label: 'Existencias', group: 'Inventario', path: `${INVENTORY}/stock`, period: false },
  { id: 'en-uso', label: 'Discos en uso', group: 'Inventario', path: `${INVENTORY}/in-use`, period: false },
  { id: 'movimientos', label: 'Movimientos', group: 'Inventario', path: `${INVENTORY}/movements`, period: true },
  { id: 'tiempos', label: 'Tiempos de uso', group: 'Inventario', path: `${INVENTORY}/usage-times`, period: true },
  { id: 'compras', label: 'Compras por proveedor', group: 'Inventario', path: `${INVENTORY}/purchases`, period: true },
]

export interface DayRange {
  from: string
  to: string
}

/** Filtros de los reportes de inventario (vacío = todos). */
export interface ReportFilter {
  materialId?: string
  referenceId?: string
}

/** Periodo y filtros de un reporte. */
export type ReportParams = DayRange & ReportFilter

const def = (id: ReportApiId) => REPORTS_API.find((r) => r.id === id)!

/** Solo los reportes de inventario se filtran por material y referencia (el servidor no los acepta en producción). */
export const hasInventoryFilters = (id: ReportApiId) => def(id).group === 'Inventario'

/** Ruta y parámetros de la petición: el periodo solo viaja si el reporte lo usa; los filtros, si se eligieron. */
export function reportRequest(id: ReportApiId, { from, to, materialId, referenceId }: ReportParams) {
  const r = def(id)
  const filters = hasInventoryFilters(id) ? { ...(materialId && { materialId }), ...(referenceId && { referenceId }) } : {}
  return { path: r.path, query: { ...(r.period && { from, to }), ...filters } }
}

/** Referencias que se ofrecen al filtrar: las del material elegido (por su nombre) o todas, ordenadas por material y medida. */
export function referenceOptions(refs: { id: string; name: string; material: string }[], material: string) {
  return refs
    .filter((r) => !material || r.material === material)
    .map((r) => ({ value: r.id, label: `${r.material} · ${r.name}` }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }))
}

export const reportFileName = (id: ReportApiId, range: DayRange) => (def(id).period ? `${id}_${range.from}_${range.to}.xlsx` : `${id}.xlsx`)

export const yearToDate = (today: string): DayRange => ({ from: `${today.slice(0, 4)}-01-01`, to: today })

/** Conteos del consolidado (`{ key, pieces }`) como puntos de gráfico. */
export const countPoints = (counts: { key: string; pieces: number }[], label: (key: string) => string = (k) => k) =>
  counts.map((c) => ({ key: c.key, label: label(c.key), value: c.pieces }))

export const MOVEMENT_LABEL = { INTAKE: 'Ingreso', DELIVERY: 'Entrega', RETURN: 'Devolución' } as const
