// ===== «Mis gráficas» desde el servidor (puro) =====
// La gráfica guardada dice qué mostrar; las cifras salen de los reportes del servidor (consolidado y existencias).
// Solo lo que el servidor ya calcula (decidido por Sara el 19-dic-2026).
import { AREA_LABEL } from './orderListApi'
import { piecesSeries } from './homeApi'
import { countPoints } from './reportsApi'

export type ChartMetricApi = 'VALID_PIECES' | 'AVAILABLE_DISCS'
export type ChartDimensionApi = 'DAY' | 'WEEK' | 'MONTH' | 'AREA' | 'MATERIAL' | 'PROCEDURE' | 'REFERENCE'
export type ChartTypeApi = 'BAR' | 'HBAR' | 'LINE' | 'AREA' | 'PIE' | 'DONUT' | 'TABLE'

export const CHART_METRICS_API: { id: ChartMetricApi; label: string; unit: string; short: string }[] = [
  { id: 'VALID_PIECES', label: 'Piezas válidas', unit: 'pzs.', short: 'Piezas' },
  { id: 'AVAILABLE_DISCS', label: 'Discos disponibles (ahora)', unit: 'discos', short: 'Discos' },
]

export const CHART_DIMENSIONS_API: Record<ChartMetricApi, { id: ChartDimensionApi; label: string }[]> = {
  VALID_PIECES: [
    { id: 'DAY', label: 'Día' },
    { id: 'WEEK', label: 'Semana' },
    { id: 'MONTH', label: 'Mes' },
    { id: 'AREA', label: 'Área' },
    { id: 'MATERIAL', label: 'Material' },
    { id: 'PROCEDURE', label: 'Procedimiento' },
  ],
  AVAILABLE_DISCS: [
    { id: 'REFERENCE', label: 'Referencia' },
    { id: 'MATERIAL', label: 'Material' },
  ],
}

export const metricOf = (id: ChartMetricApi) => CHART_METRICS_API.find((m) => m.id === id)!

/** Si la agrupación no es de la métrica, la primera que sí lo es. */
export const fixDimension = (metric: ChartMetricApi, dimension: ChartDimensionApi) =>
  CHART_DIMENSIONS_API[metric].some((d) => d.id === dimension) ? dimension : CHART_DIMENSIONS_API[metric][0].id

export const chartSubtitle = (c: { metric: ChartMetricApi; dimension: ChartDimensionApi }) =>
  `${metricOf(c.metric).label} · por ${CHART_DIMENSIONS_API[c.metric].find((d) => d.id === c.dimension)!.label.toLowerCase()}`

type Count = { key: string; pieces: number }
interface Consolidated {
  byDay: Count[]
  byMonth: Count[]
  byArea: Count[]
  byMaterial: Count[]
  byProcedure: Count[]
}

export function piecesPoints(c: Consolidated, dimension: ChartDimensionApi) {
  switch (dimension) {
    case 'DAY':
      return piecesSeries(c, 'dia')
    case 'WEEK':
      return piecesSeries(c, 'semana')
    case 'MONTH':
      return piecesSeries(c, 'mes')
    case 'AREA':
      return countPoints(c.byArea, (k) => AREA_LABEL[k as keyof typeof AREA_LABEL] ?? k)
    case 'PROCEDURE':
      return countPoints(c.byProcedure)
    default:
      return countPoints(c.byMaterial)
  }
}

interface StockItem {
  referenceId: string
  name: string
  material: string
  available: number
}

/** Discos disponibles de ahora: uno por referencia o sumados por material (en el orden en que aparecen). */
export function stockPoints(stock: { items: StockItem[] }, dimension: ChartDimensionApi) {
  if (dimension === 'REFERENCE') return stock.items.map((i) => ({ key: i.referenceId, label: `${i.material} ${i.name}`, value: i.available }))
  const byMaterial = new Map<string, number>()
  for (const i of stock.items) byMaterial.set(i.material, (byMaterial.get(i.material) ?? 0) + i.available)
  return [...byMaterial].map(([material, value]) => ({ key: material, label: material, value }))
}

// ---------- Excel de una gráfica ----------

/** Excel limita el nombre de la hoja a 31 caracteres y no admite `: \ / ? * [ ]`. */
const sheetName = (name: string) =>
  name
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31)
    .trim() || 'Gráfica'

const fileSafe = (name: string) => name.replace(/[^\wáéíóúñü-]+/gi, '_').replace(/^_+|_+$/g, '') || 'grafica'

/**
 * La hoja de Excel de una gráfica: los mismos puntos que se dibujan (agrupación y valor) y el total. Solo conteos por
 * día, área, material, procedimiento o referencia: nunca datos de pacientes. Las piezas llevan el periodo en el nombre
 * del archivo; los discos disponibles son de ahora.
 */
export function chartExcel(
  c: { name: string; metric: ChartMetricApi; dimension: ChartDimensionApi },
  points: { label: string; value: number }[],
  range: { from: string; to: string },
) {
  const dim = CHART_DIMENSIONS_API[c.metric].find((d) => d.id === c.dimension)!.label
  const metric = metricOf(c.metric).short
  const total = points.reduce((a, p) => a + p.value, 0)
  const period = c.metric === 'VALID_PIECES' ? `_${range.from}_${range.to}` : ''
  return {
    sheet: sheetName(c.name),
    rows: [...points.map((p) => ({ [dim]: p.label, [metric]: p.value })), { [dim]: 'Total', [metric]: total }],
    fileName: `${fileSafe(c.name)}${period}.xlsx`,
  }
}
