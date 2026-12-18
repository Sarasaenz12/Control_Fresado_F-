// ===== Gráficas personalizadas: configuración nueva, combinaciones permitidas y textos (puros) =====
import type { ChartConfig, ChartType, Dimension, Filters, Metric } from '../models/types'
import { DIMENSIONS, METRICS, dimensionAllowed, typeAllowed } from './analytics'

/** Gráfica nueva: unidades físicas por procedimiento, en barras y sin filtros. */
export const newChart = (id: string, now: string): ChartConfig => ({
  id,
  name: 'Nueva gráfica',
  metric: 'physical',
  dimension: 'procedimiento',
  type: 'bar',
  granularity: 'mes',
  filters: {},
  onDashboard: false,
  createdAt: now,
  updatedAt: now,
})

/** Copia de una gráfica: otro id, «(copia)» en el nombre y fuera del dashboard. */
export const duplicateChart = (c: ChartConfig, id: string, now: string): ChartConfig => ({
  ...c,
  id,
  name: c.name + ' (copia)',
  onDashboard: false,
  createdAt: now,
  updatedAt: now,
})

/** Filtros con valor (los vacíos no filtran). */
export const stripEmpty = (f: Filters): Filters => Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Filters

/** Si una dimensión puede desglosar la gráfica en series ('null' si se puede; si no, el motivo). */
export function seriesAllowed(c: Pick<ChartConfig, 'metric' | 'dimension'>, d: Dimension): string | null {
  if (d === c.dimension) return 'Ya es la agrupación principal.'
  return dimensionAllowed(c.metric, d)
}

/** Restricciones del tipo de gráfica, más las adicionales cuando se desglosa en series. */
export function seriesTypeAllowed(t: ChartType, c: Pick<ChartConfig, 'metric' | 'dimension' | 'series'>): string | null {
  if (c.series && (t === 'pie' || t === 'donut')) return 'Una gráfica circular no admite series desglosadas.'
  if (c.series && t === 'hbar') return 'Con series desglosadas usa barras verticales (apiladas).'
  return typeAllowed(t, c.dimension, c.metric)
}

/** Ajusta automáticamente selecciones incompatibles (agrupación, serie y tipo). */
export function fixChart(c: ChartConfig): ChartConfig {
  const n = { ...c }
  if (dimensionAllowed(n.metric, n.dimension)) n.dimension = DIMENSIONS.find((d) => !dimensionAllowed(n.metric, d.id))!.id
  if (n.series && seriesAllowed(n, n.series)) n.series = undefined
  if (seriesTypeAllowed(n.type, n)) n.type = n.series ? 'bar' : n.dimension === 'fecha' ? 'line' : 'bar'
  return n
}

const dimLabel = (d?: Dimension) => DIMENSIONS.find((x) => x.id === d)?.label
const metric = (m: Metric) => METRICS.find((x) => x.id === m)

/** «Unidades por procedimiento y material», para la tarjeta de Mis gráficas. */
export const chartSubtitle = (c: ChartConfig) =>
  `${metric(c.metric)?.short} por ${dimLabel(c.dimension)?.toLowerCase()}${c.series ? ' y ' + dimLabel(c.series)?.toLowerCase() : ''}`

/** Subtítulo de la vista previa del constructor. */
export const previewSubtitle = (c: ChartConfig) =>
  `${metric(c.metric)?.label} · ${dimLabel(c.dimension)}${c.series ? ' · desglosado por ' + dimLabel(c.series)?.toLowerCase() : ''}${Object.values(c.filters).some(Boolean) ? ' · con filtros' : ''}`

/** Aclaración de cómo se calcula una métrica de inventario (null si no necesita). */
export function metricNote(m: Metric): string | null {
  if (m === 'stock' || m === 'low_refs' || m === 'out_refs')
    return 'Es la foto actual del inventario (según el stock mínimo configurado); el filtro de periodo no la modifica.'
  if (m === 'units_per_disc')
    return 'Promedio de unidades fresadas (válidas y reprocesos) por disco entregado. Agrupa por disco para ver las unidades de cada uno.'
  if (m === 'usage_days') return 'Promedio de días entre la entrega y la fecha final, solo para discos retirados con ambas fechas registradas.'
  return null
}

/** Nombre obligatorio de la gráfica ('' si es válido). */
export const chartNameError = (name: string) => (name.trim() ? '' : 'Escribe un nombre.')
