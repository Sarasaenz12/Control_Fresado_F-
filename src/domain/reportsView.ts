// ===== Reportes prediseñados: tablas de producción, participación y comparación entre periodos (puros) =====
import type { AppState, Dimension, Filters, Granularity, Metric } from '../models/types'
import { aggregate, dimLabel, type Point } from './analytics'

export interface Period {
  from: string
  to: string
}

/** Unidades físicas y válidas por periodo, para la gráfica y la tabla de producción. */
export function productionRows(s: AppState, f: Filters, g: Granularity) {
  const va = aggregate(s, 'valid', 'fecha', f, g)
  return aggregate(s, 'physical', 'fecha', f, g).map((p) => ({
    label: p.label,
    'Unidades físicas': p.value,
    'Unidades válidas': va.find((v) => v.key === p.key)?.value ?? 0,
  }))
}

/** Filas de la tabla de un reporte por grupo: unidades, participación y discos distintos (no aplica al agrupar por disco). */
export function dimensionRows(data: Point[], discs: Point[], dim: Dimension): (string | number)[][] {
  const totalU = data.reduce((a, d) => a + d.value, 0)
  return data.map((d) => [
    d.label,
    d.value,
    totalU ? Math.round((d.value / totalU) * 100) + '%' : '0%',
    dim === 'disco' ? '' : (discs.find((x) => x.key === d.key)?.value ?? 0),
  ])
}

/** Variación porcentual con signo de A respecto a B; sin base no hay variación. */
export const variation = (a: number, b: number) => (b ? `${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%` : '—')

const monthStart = (d: Date, add: number) => new Date(d.getFullYear(), d.getMonth() + add, 1).toISOString().slice(0, 10)

/** Periodos iniciales de la comparación: A el mes anterior, B el previo a ese. */
export const defaultComparePeriods = (now: Date): { a: Period; b: Period } => ({
  a: { from: monthStart(now, -1), to: monthStart(now, 0) },
  b: { from: monthStart(now, -2), to: monthStart(now, -1) },
})

/** Compara dos periodos agrupando por una dimensión; cada periodo reemplaza las fechas del filtro general. */
export function compareRows(s: AppState, metric: Metric, dim: Dimension, f: Filters, a: Period, b: Period) {
  const base = { ...f, from: undefined, to: undefined }
  const da = aggregate(s, metric, dim, { ...base, ...a })
  const db = aggregate(s, metric, dim, { ...base, ...b })
  const keys = [...new Set([...da, ...db].map((x) => x.key))]
  const rows = keys.map((k) => {
    const va = da.find((x) => x.key === k)?.value ?? 0
    const vb = db.find((x) => x.key === k)?.value ?? 0
    return { label: dimLabel(s, dim, k), 'Periodo A': va, 'Periodo B': vb, delta: vb ? Math.round(((va - vb) / vb) * 100) : null }
  })
  const sum = (p: Point[]) => p.reduce((x, y) => x + y.value, 0)
  return { rows, totalA: sum(da), totalB: sum(db) }
}

/** Filtros aplicados, para el pie del reporte impreso. */
export const printableFilters = (f: Filters) =>
  Object.entries(f)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ') || 'ninguno'
