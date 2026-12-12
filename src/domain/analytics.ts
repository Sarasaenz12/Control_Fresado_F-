// ===== Motor de estadísticas: todas las gráficas derivan de los mismos registros vigentes =====
import type { AppState, ChartType, Dimension, Filters, Granularity, Metric } from '../models/types'
import { orderStatus, requiresMilling } from './rules'
import { VERIF_LABEL, today } from './labels'
import { daysBetween, discUsage, referenceFull, stockLevels } from './inventory'

type V = string | string[] | undefined
interface Row {
  date: string
  procedure: V
  material: V
  brand: V
  color: V
  thickness: V
  area: V
  client: V
  disc: V
  status: V
  reason?: V
  order?: V
  reference?: V
  dtype?: V
  physical: number
  valid: number
  reprocess: number
  /** Valor de las métricas de inventario (1 por disco, o días de utilización). */
  inv?: number
}
export const INVENTORY_METRICS: Metric[] = ['stock', 'low_refs', 'out_refs', 'intakes', 'outputs', 'retired', 'usage_days', 'units_per_disc']
/** Métricas que se agregan como promedio (no como suma). */
export const AVG_METRICS: Metric[] = ['usage_days', 'units_per_disc']
const isAvg = (m: Metric) => AVG_METRICS.includes(m)
/** Métricas que describen la situación actual (no tienen evolución en el tiempo). */
const SNAPSHOT: Metric[] = ['stock', 'low_refs', 'out_refs']
export const isInventoryMetric = (m: Metric) => INVENTORY_METRICS.includes(m)

export const METRICS: { id: Metric; label: string; short: string; unit: string }[] = [
  { id: 'physical', label: 'Unidades fresadas físicamente', short: 'Unid. físicas', unit: 'u.' },
  { id: 'valid', label: 'Unidades válidas', short: 'Unid. válidas', unit: 'u.' },
  { id: 'discs', label: 'Cantidad de discos distintos', short: 'Discos', unit: 'discos' },
  { id: 'orders', label: 'Cantidad de órdenes', short: 'Órdenes', unit: 'órdenes' },
  { id: 'discrepancies', label: 'Cantidad de discrepancias', short: 'Discrepancias', unit: 'disc.' },
  { id: 'reprocesses', label: 'Cantidad de reprocesos', short: 'Reprocesos', unit: 'reprocesos' },
  { id: 'stock', label: 'Existencias disponibles (actuales)', short: 'Existencias', unit: 'discos' },
  { id: 'low_refs', label: 'Referencias con stock bajo (actuales)', short: 'Stock bajo', unit: 'referencias' },
  { id: 'out_refs', label: 'Referencias agotadas (actuales)', short: 'Agotadas', unit: 'referencias' },
  { id: 'intakes', label: 'Ingresos de discos nuevos', short: 'Ingresos', unit: 'discos' },
  { id: 'outputs', label: 'Salidas (entregas a fresado)', short: 'Salidas', unit: 'discos' },
  { id: 'retired', label: 'Discos retirados', short: 'Retirados', unit: 'discos' },
  { id: 'usage_days', label: 'Duración promedio de utilización', short: 'Días de uso', unit: 'días' },
  { id: 'units_per_disc', label: 'Unidades fresadas por disco (promedio)', short: 'Unid. por disco', unit: 'u./disco' },
]
export const DIMENSIONS: { id: Dimension; label: string }[] = [
  { id: 'fecha', label: 'Fecha' },
  { id: 'procedimiento', label: 'Procedimiento' },
  { id: 'material', label: 'Material' },
  { id: 'marca', label: 'Marca' },
  { id: 'color', label: 'Color' },
  { id: 'espesor', label: 'Altura' },
  { id: 'area', label: 'Área' },
  { id: 'cliente', label: 'Cliente o doctor' },
  { id: 'disco', label: 'Disco' },
  { id: 'estado', label: 'Estado de la orden' },
  { id: 'motivo', label: 'Motivo de reproceso' },
  { id: 'referencia', label: 'Referencia de disco' },
  { id: 'tipo', label: 'Tipo de disco' },
]
export const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'bar', label: 'Barras verticales' },
  { id: 'hbar', label: 'Barras horizontales' },
  { id: 'line', label: 'Líneas' },
  { id: 'pie', label: 'Circular' },
  { id: 'donut', label: 'Dona' },
  { id: 'area', label: 'Área' },
  { id: 'table', label: 'Tabla de datos' },
]

/** Compatibilidad métrica ↔ dimensión para evitar gráficas engañosas. */
export function dimensionAllowed(m: Metric, d: Dimension): string | null {
  if (isInventoryMetric(m)) {
    if (['procedimiento', 'cliente', 'estado', 'motivo'].includes(d))
      return 'Las métricas de inventario se agrupan por características del disco, fecha o área.'
    if (d === 'disco' && !isAvg(m)) return 'Agrupar por disco siempre daría 1 por disco.'
    if (SNAPSHOT.includes(m) && d === 'fecha') return 'Es una foto actual del inventario: agrúpala por referencia, material, marca o tipo.'
    if (SNAPSHOT.includes(m) && d === 'area') return 'Las existencias aún no tienen área: se asigna al entregar el disco.'
    return null
  }
  if (d === 'motivo' && m !== 'reprocesses') return 'El motivo solo aplica a reprocesos.'
  if (m === 'discs' && d === 'disco') return 'Contar discos agrupando por disco siempre daría 1.'
  if (m === 'orders' && ['marca', 'color', 'espesor', 'disco', 'material', 'referencia', 'tipo'].includes(d))
    return 'Una orden puede usar varios discos: esta agrupación contaría órdenes más de una vez.'
  if (m === 'discrepancies' && ['marca', 'color', 'espesor', 'disco', 'area', 'material', 'referencia', 'tipo'].includes(d))
    return 'Las discrepancias se registran por procedimiento, no por disco.'
  return null
}
export function typeAllowed(t: ChartType, d: Dimension, m: Metric): string | null {
  if ((t === 'line' || t === 'area') && d !== 'fecha') return 'Líneas y áreas solo tienen sentido para series en el tiempo.'
  if ((t === 'pie' || t === 'donut') && d === 'fecha') return 'Una gráfica circular no representa bien la evolución temporal.'
  if ((t === 'pie' || t === 'donut') && isAvg(m)) return 'Un promedio no se reparte en partes de un total.'
  if ((t === 'pie' || t === 'donut') && (m === 'discs' || m === 'orders') && d === 'procedimiento')
    return 'Las partes se solaparían (un disco u orden aparece en varios procedimientos).'
  return null
}

const name = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name ?? id ?? '—'

const discCols = (s: AppState, d?: AppState['discs'][number]) => ({
  material: d?.material,
  brand: d?.brand,
  color: d?.color,
  thickness: d?.thickness,
  area: d?.area || undefined,
  reference: d?.reference,
  dtype: d?.type ?? s.catalogs.references.find((r) => r.id === d?.reference)?.type,
})
function inventoryRows(s: AppState, metric: Metric): Row[] {
  const base = { procedure: undefined, client: undefined, status: undefined, physical: 0, valid: 0, reprocess: 0 }
  const out: Row[] = []
  if (metric === 'stock')
    s.discs
      .filter((d) => d.status === 'disponible')
      .forEach((d) => out.push({ ...base, ...discCols(s, d), area: 'sin_entregar', date: today(), disc: d.id, inv: 1 }))
  if (metric === 'intakes')
    s.discs
      .filter((d) => d.origin === 'ingreso' && d.receivedAt)
      .forEach((d) => out.push({ ...base, ...discCols(s, d), date: d.receivedAt!.slice(0, 10), disc: d.id, inv: 1 }))
  if (metric === 'outputs')
    s.movements
      .filter((m) => m.type === 'entrega')
      .forEach((m) =>
        m.discIds.forEach((id) => {
          const d = s.discs.find((x) => x.id === id)
          out.push({ ...base, ...discCols(s, d), area: m.area ?? d?.area, date: m.date.slice(0, 10), disc: id, inv: 1 })
        }),
      )
  if (metric === 'retired')
    s.discs
      .filter((d) => (d.status === 'retirado' || d.status === 'eliminado') && d.finishedAt)
      .forEach((d) => out.push({ ...base, ...discCols(s, d), date: d.finishedAt!.slice(0, 10), disc: d.id, inv: 1 }))
  if (metric === 'low_refs' || metric === 'out_refs') {
    const want = metric === 'low_refs' ? 'bajo' : 'agotado'
    stockLevels(s)
      .filter((x) => x.state === want)
      .forEach(({ r }) =>
        out.push({
          ...base,
          material: r.material,
          brand: r.brand,
          color: r.color,
          thickness: r.thickness,
          area: undefined,
          reference: r.id,
          dtype: r.type,
          date: today(),
          disc: undefined,
          inv: 1,
        }),
      )
  }
  if (metric === 'units_per_disc')
    s.discs
      .filter((d) => d.status !== 'disponible')
      .forEach((d) =>
        out.push({ ...base, ...discCols(s, d), date: (d.finishedAt ?? d.deliveredAt ?? d.createdAt).slice(0, 10), disc: d.id, inv: discUsage(s, d.id).units }),
      )
  if (metric === 'usage_days')
    s.discs.forEach((d) => {
      const n = daysBetween(d.deliveredAt, d.finishedAt)
      if (n !== null && n >= 0 && (d.status === 'retirado' || d.status === 'eliminado'))
        out.push({ ...base, ...discCols(s, d), date: d.finishedAt!.slice(0, 10), disc: d.id, inv: n })
    })
  return out
}

function buildRows(s: AppState, metric: Metric): Row[] {
  if (isInventoryMetric(metric)) return inventoryRows(s, metric)
  const discOf = (id: string) => s.discs.find((d) => d.id === id)
  const orderOf = (id: string | null) => (id ? s.orders.find((o) => o.id === id) : undefined)
  const stCache = new Map<string, string>()
  const st = (id?: string | null) => {
    if (!id) return 'historico'
    if (!stCache.has(id)) {
      const o = orderOf(id)
      stCache.set(id, o ? orderStatus(s, o) : 'historico')
    }
    return stCache.get(id)!
  }
  if (metric === 'orders') {
    return s.orders.map((o) => {
      const recs = s.records.filter((r) => r.orderId === o.id && !r.voided)
      const ds = recs.map((r) => discOf(r.discId)!).filter(Boolean)
      const client = s.clients.find((c) => c.id === o.client)
      return {
        date: o.createdAt.slice(0, 10),
        procedure: o.lines.map((l) => l.procedure),
        material: [...new Set(o.lines.map((l) => l.material!).filter(Boolean))],
        brand: ds.map((d) => d.brand),
        color: ds.map((d) => d.color),
        thickness: ds.map((d) => d.thickness),
        area: client?.area,
        client: o.client,
        reference: ds.map((d) => d.reference!).filter(Boolean),
        disc: ds.map((d) => d.id),
        status: st(o.id),
        physical: 0,
        valid: 0,
        reprocess: 0,
        order: o.id,
      }
    })
  }
  if (metric === 'discrepancies') {
    return s.discrepancies.map((d) => {
      const o = orderOf(d.orderId)
      const l = o?.lines.find((x) => x.id === d.lineId)
      const client = s.clients.find((c) => c.id === o?.client)
      return {
        date: d.detectedAt.slice(0, 10),
        procedure: l?.procedure,
        material: l?.material,
        brand: undefined,
        color: undefined,
        thickness: undefined,
        area: client?.area,
        client: o?.client,
        disc: undefined,
        status: d.status,
        physical: 0,
        valid: 0,
        reprocess: 0,
        order: d.orderId,
      }
    })
  }
  const rows: Row[] = []
  for (const r of s.records) {
    if (r.voided) continue
    const d = discOf(r.discId)
    const o = orderOf(r.orderId)
    rows.push({
      ...discCols(s, d),
      date: (r.milledAt ?? r.registeredAt).slice(0, 10),
      procedure: r.procedure,
      material: d?.material,
      brand: d?.brand,
      color: d?.color,
      thickness: d?.thickness,
      area: d?.area,
      client: o?.client,
      disc: r.discId,
      status: st(r.orderId),
      physical: r.qty,
      valid: r.qty,
      reprocess: 0,
      order: r.orderId ?? undefined,
    })
  }
  for (const x of s.reprocesses) {
    if (x.voided) continue
    const d = discOf(x.discId)
    const o = orderOf(x.orderId)
    const l = o?.lines.find((y) => y.id === x.lineId)
    rows.push({
      ...discCols(s, d),
      date: x.date.slice(0, 10),
      procedure: l?.procedure,
      material: d?.material,
      brand: d?.brand,
      color: d?.color,
      thickness: d?.thickness,
      area: d?.area,
      client: o?.client,
      disc: x.discId,
      status: st(x.orderId),
      reason: x.reason,
      physical: x.qty,
      valid: 0,
      reprocess: 1,
      order: x.orderId,
    })
  }
  if (metric === 'reprocesses') return rows.filter((r) => r.reprocess > 0)
  return rows
}

const match = (v: V, f?: string) => !f || (Array.isArray(v) ? v.includes(f) : v === f)
export function applyFilters<T extends Row>(rows: T[], f: Filters) {
  return rows.filter(
    (r) =>
      (!f.from || r.date >= f.from) &&
      (!f.to || r.date <= f.to) &&
      match(r.area, f.area) &&
      match(r.material, f.material) &&
      match(r.procedure, f.procedure) &&
      match(r.brand, f.brand) &&
      match(r.color, f.color) &&
      match(r.thickness, f.thickness) &&
      match(r.client, f.client) &&
      match(r.disc, f.disc) &&
      match(r.status, f.status) &&
      match(r.reference, f.reference) &&
      match(r.dtype, f.dtype),
  )
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function dateKey(d: string, g: Granularity) {
  if (g === 'anio') return d.slice(0, 4)
  if (g === 'mes') return d.slice(0, 7)
  if (g === 'semana') {
    const x = new Date(d + 'T12:00:00')
    const day = (x.getDay() + 6) % 7
    x.setDate(x.getDate() - day)
    return x.toISOString().slice(0, 10)
  }
  return d
}
export function dateLabel(k: string, g: Granularity) {
  if (g === 'anio') return k
  if (g === 'mes') return `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}`
  const label = `${+k.slice(8, 10)} ${MONTHS[+k.slice(5, 7) - 1]}`
  return g === 'semana' ? `Sem. ${label}` : label
}

function dimValue(r: Row, d: Dimension): V {
  switch (d) {
    case 'procedimiento':
      return r.procedure
    case 'material':
      return r.material
    case 'marca':
      return r.brand
    case 'color':
      return r.color
    case 'espesor':
      return r.thickness
    case 'area':
      return r.area
    case 'cliente':
      return r.client ?? 'sin_cliente'
    case 'disco':
      return r.disc
    case 'estado':
      return r.status
    case 'motivo':
      return r.reason
    case 'referencia':
      return r.reference
    case 'tipo':
      return r.dtype
    default:
      return r.date
  }
}
export function dimLabel(s: AppState, d: Dimension, k: string, g: Granularity = 'mes') {
  const c = s.catalogs
  switch (d) {
    case 'fecha':
      return dateLabel(k, g)
    case 'procedimiento':
      return name(c.procedures, k)
    case 'material':
      return name(c.materials, k)
    case 'marca':
      return name(c.brands, k)
    case 'color':
      return name(c.colors, k)
    case 'espesor':
      return name(c.thicknesses, k)
    case 'area':
      return k === 'sin_entregar' ? 'Sin entregar' : k === 'sin_dato' ? 'Sin área' : name(c.areas, k)
    case 'motivo':
      return name(c.reasons, k)
    case 'cliente':
      return k === 'sin_cliente' ? 'Histórico sin orden' : (s.clients.find((x) => x.id === k)?.name ?? k)
    case 'estado':
      return ({ ...VERIF_LABEL, historico: 'Histórico', abierta: 'Abierta', resuelta: 'Resuelta' } as Record<string, string>)[k] ?? k
    case 'referencia':
      return k === 'sin_dato' ? 'Sin referencia' : referenceFull(s, k)
    case 'tipo':
      return k === 'sin_dato' ? 'Sin tipo' : name(c.discTypes, k)
    case 'disco': {
      const d = s.discs.find((x) => x.id === k)
      return d ? (d.number ?? 'Sin número') : k
    }
    default:
      return k
  }
}

export interface Point {
  key: string
  label: string
  value: number
}
export function aggregate(s: AppState, metric: Metric, dim: Dimension, filters: Filters, g: Granularity = 'mes'): Point[] {
  const rows = applyFilters(buildRows(s, metric), filters)
  const groups = new Map<string, { sum: number; set: Set<string>; n: number }>()
  for (const r of rows) {
    let keys = dimValue(r, dim)
    if (dim === 'fecha') keys = dateKey(r.date, g)
    const arr = Array.isArray(keys) ? [...new Set(keys)] : [keys ?? 'sin_dato']
    for (const k of arr) {
      if (!groups.has(k)) groups.set(k, { sum: 0, set: new Set(), n: 0 })
      const gr = groups.get(k)!
      gr.n++
      if (isInventoryMetric(metric)) gr.sum += r.inv ?? 0
      else if (metric === 'physical') gr.sum += r.physical
      else if (metric === 'valid') gr.sum += r.valid
      else if (metric === 'reprocesses') gr.sum += r.reprocess
      else if (metric === 'discs') (Array.isArray(r.disc) ? r.disc : [r.disc]).forEach((x) => x && gr.set.add(x))
      else gr.sum += 1
    }
  }
  let pts = [...groups.entries()].map(([key, g2]) => ({
    key,
    label: dimLabel(s, dim, key, g),
    value: metric === 'discs' ? g2.set.size : isAvg(metric) ? Math.round((g2.sum / Math.max(g2.n, 1)) * 10) / 10 : g2.sum,
  }))
  if (dim === 'fecha') pts.sort((a, b) => a.key.localeCompare(b.key))
  else pts.sort((a, b) => b.value - a.value)
  if (metric === 'valid' || metric === 'physical' || metric === 'reprocesses') pts = pts.filter((p) => p.value > 0)
  return pts
}

/** Total escalar con filtros (para KPIs). */
export function total(s: AppState, metric: Metric, f: Filters) {
  const rows = applyFilters(buildRows(s, metric), f)
  if (metric === 'physical') return rows.reduce((a, r) => a + r.physical, 0)
  if (metric === 'valid') return rows.reduce((a, r) => a + r.valid, 0)
  if (metric === 'reprocesses') return rows.reduce((a, r) => a + r.reprocess, 0)
  if (metric === 'discs') return new Set(rows.flatMap((r) => (Array.isArray(r.disc) ? r.disc : [r.disc])).filter(Boolean)).size
  if (isAvg(metric)) return rows.length ? Math.round((rows.reduce((a, r) => a + (r.inv ?? 0), 0) / rows.length) * 10) / 10 : 0
  return rows.length
}

/** Serie desglosada: una fila por categoría de la dimensión y una columna por categoría de la serie. */
export function aggregateSeries(s: AppState, metric: Metric, dim: Dimension, series: Dimension, filters: Filters, g: Granularity = 'mes') {
  const rows = applyFilters(buildRows(s, metric), filters)
  const cell = new Map<string, Map<string, { sum: number; n: number; set: Set<string> }>>()
  const totals = new Map<string, number>()
  const keysOf = (r: Row, d: Dimension) => {
    let v = dimValue(r, d)
    if (d === 'fecha') v = dateKey(r.date, g)
    return Array.isArray(v) ? [...new Set(v)] : [v ?? 'sin_dato']
  }
  for (const r of rows) {
    const val = isInventoryMetric(metric)
      ? (r.inv ?? 0)
      : metric === 'physical'
        ? r.physical
        : metric === 'valid'
          ? r.valid
          : metric === 'reprocesses'
            ? r.reprocess
            : 1
    for (const a of keysOf(r, dim))
      for (const b of keysOf(r, series)) {
        if (!cell.has(a)) cell.set(a, new Map())
        const m = cell.get(a)!
        if (!m.has(b)) m.set(b, { sum: 0, n: 0, set: new Set() })
        const c = m.get(b)!
        c.sum += val
        c.n++
        if (metric === 'discs') (Array.isArray(r.disc) ? r.disc : [r.disc]).forEach((x) => x && c.set.add(x))
        totals.set(b, (totals.get(b) ?? 0) + val)
      }
  }
  const sKeys = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  const top = sKeys.slice(0, 8)
  const label = (k: string) => dimLabel(s, series, k, g)
  const keys = top.map(label).concat(sKeys.length > 8 ? ['Otros'] : [])
  let dimKeys = [...cell.keys()]
  dimKeys =
    dim === 'fecha'
      ? dimKeys.sort((a, b) => a.localeCompare(b))
      : dimKeys.sort((a, b) => [...cell.get(b)!.values()].reduce((x, c) => x + c.sum, 0) - [...cell.get(a)!.values()].reduce((x, c) => x + c.sum, 0))
  const data = dimKeys.map((a) => {
    const row: Record<string, string | number> = { label: dimLabel(s, dim, a, g) }
    keys.forEach((k) => (row[k] = 0))
    cell.get(a)!.forEach((c, b) => {
      const v = metric === 'discs' ? c.set.size : isAvg(metric) ? Math.round((c.sum / Math.max(c.n, 1)) * 10) / 10 : c.sum
      const k = top.includes(b) ? label(b) : 'Otros'
      row[k] = (row[k] as number) + v
    })
    return row
  })
  return { data, keys }
}

/** Solicitadas vs fresadas (válidas) por procedimiento, respetando filtros de órdenes. */
export function requestedVsMilled(s: AppState, f: Filters) {
  const out = new Map<string, { req: number; auth: number; valid: number }>()
  for (const o of s.orders) {
    const d = o.createdAt.slice(0, 10)
    if ((f.from && d < f.from) || (f.to && d > f.to)) continue
    const client = s.clients.find((c) => c.id === o.client)
    if (f.area && client?.area !== f.area) continue
    for (const l of o.lines) {
      if (!requiresMilling(s, l.procedure)) continue
      if (f.procedure && l.procedure !== f.procedure) continue
      if (f.material && l.material !== f.material) continue
      const e = out.get(l.procedure) ?? { req: 0, auth: 0, valid: 0 }
      e.req += l.requested
      e.auth += l.authStatus === 'autorizado' ? l.authorized : 0
      e.valid += s.records.filter((r) => r.lineId === l.id && !r.voided).reduce((a, r) => a + r.qty, 0)
      out.set(l.procedure, e)
    }
  }
  return [...out.entries()].map(([k, v]) => ({ label: name(s.catalogs.procedures, k), Solicitadas: v.req, Autorizadas: v.auth, Fresadas: v.valid }))
}

export function pickGranularity(f: Filters): Granularity {
  if (!f.from || !f.to) return 'mes'
  const days = (new Date(f.to).getTime() - new Date(f.from).getTime()) / 864e5
  return days <= 31 ? 'dia' : days <= 120 ? 'semana' : 'mes'
}
