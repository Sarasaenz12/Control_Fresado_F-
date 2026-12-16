// ===== Cálculos de los reportes de inventario, ciclo de utilización e informe mensual (puros) =====
import type { AppState, Disc, Filters } from '../models/types'
import type { Point } from './analytics'
import { daysBetween, discUsage, stockLevels } from './inventory'

type MillingUnit = 'physical' | 'valid' | 'records'

/** Existencias por referencia que respetan los filtros de características. */
export const filterStockLevels = (s: AppState, f: Filters) =>
  stockLevels(s).filter(
    ({ r }) =>
      (!f.reference || r.id === f.reference) &&
      (!f.material || r.material === f.material) &&
      (!f.brand || r.brand === f.brand) &&
      (!f.dtype || r.type === f.dtype) &&
      (!f.color || r.color === f.color) &&
      (!f.thickness || r.thickness === f.thickness),
  )

export interface ConsumptionRow {
  id: string
  row: Record<string, number>
  total: number
  avg: number
}

/** Entregas por referencia y mes (`YYYY-MM`), de mayor a menor consumo. `monthCount` da el promedio mensual. */
export function consumptionTable(s: AppState, f: Filters, monthCount: number): ConsumptionRow[] {
  const refs = new Map<string, Record<string, number>>()
  s.movements
    .filter((m) => m.type === 'entrega' && (!f.from || m.date >= f.from) && (!f.to || m.date <= f.to) && m.reference)
    .forEach((m) => {
      const r = s.catalogs.references.find((x) => x.id === m.reference)
      if (
        !r ||
        (f.material && r.material !== f.material) ||
        (f.brand && r.brand !== f.brand) ||
        (f.reference && r.id !== f.reference) ||
        (f.dtype && r.type !== f.dtype) ||
        (f.color && r.color !== f.color) ||
        (f.thickness && r.thickness !== f.thickness) ||
        (f.area && m.area !== f.area)
      )
        return
      const row = refs.get(r.id) ?? {}
      row[m.date.slice(0, 7)] = (row[m.date.slice(0, 7)] ?? 0) + m.qty
      refs.set(r.id, row)
    })
  return [...refs.entries()]
    .map(([id, row]) => {
      const total = Object.values(row).reduce((a, b) => a + b, 0)
      return { id, row, total, avg: Math.round((total / Math.max(monthCount, 1)) * 10) / 10 }
    })
    .sort((a, b) => b.total - a.total)
}

/** Une las series de ingresos y salidas por periodo (ordenado); 0 donde falta uno de los dos. */
export function mergeFlow(ins: Point[], outs: Point[]) {
  const keys = [...new Set([...ins.map((p) => p.key), ...outs.map((p) => p.key)])].sort((a, b) => a.localeCompare(b))
  return keys.map((k) => ({
    label: (ins.find((p) => p.key === k) ?? outs.find((p) => p.key === k))!.label,
    Ingresos: ins.find((p) => p.key === k)?.value ?? 0,
    Salidas: outs.find((p) => p.key === k)?.value ?? 0,
  }))
}

export interface CycleRow {
  d: Disc
  units: number
  reps: number
  days: number | null | undefined
}

/** Unidades fresadas y reprocesos por disco en el periodo, de más a menos unidades. `now`: fecha de hoy (ISO). */
export function cycleRows(s: AppState, f: Filters, now: string): CycleRow[] {
  const inRange = (date: string) => (!f.from || date >= f.from) && (!f.to || date <= f.to)
  return s.discs
    .filter((d) => d.status !== 'disponible')
    .map((d) => {
      const u = discUsage(s, d.id)
      const units =
        u.recs.filter((r) => inRange((r.milledAt ?? r.registeredAt).slice(0, 10))).reduce((a, r) => a + r.qty, 0) +
        u.reps.filter((r) => inRange(r.date.slice(0, 10))).reduce((a, r) => a + r.qty, 0)
      return {
        d,
        units,
        reps: u.reps.filter((r) => inRange(r.date.slice(0, 10))).length,
        days: daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? now : undefined)),
      }
    })
    .filter(
      (x) =>
        (!f.material || x.d.material === f.material) &&
        (!f.brand || x.d.brand === f.brand) &&
        (!f.reference || x.d.reference === f.reference) &&
        (!f.area || x.d.area === f.area) &&
        (x.units > 0 || x.reps > 0),
    )
    .sort((a, b) => b.units - a.units)
}

/** Informe mensual: una fila por día con lo fresado según la unidad elegida (null si aún no se confirma). */
export function monthlyProduction(s: AppState, month: string, unit: MillingUnit | undefined) {
  const [y, mo] = month.split('-').map(Number)
  const rows = Array.from({ length: new Date(y, mo, 0).getDate() }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, '0')}`
    const recs = s.records.filter((r) => !r.voided && r.milledAt?.slice(0, 10) === day)
    const reps = s.reprocesses.filter((r) => !r.voided && r.date.slice(0, 10) === day)
    const qty = (xs: { qty: number }[]) => xs.reduce((a, r) => a + r.qty, 0)
    const fresado = unit === 'physical' ? qty(recs) + qty(reps) : unit === 'valid' ? qty(recs) : unit === 'records' ? recs.length : null
    return { day, fresado }
  })
  const sinFecha = s.records.filter((r) => !r.voided && !r.milledAt && r.registeredAt.slice(0, 7) === month).length
  const total = rows.reduce((a, r) => a + (r.fresado ?? 0), 0)
  return { rows, sinFecha, total }
}
