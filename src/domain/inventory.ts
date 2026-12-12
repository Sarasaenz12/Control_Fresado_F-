// ===== Reglas de inventario y ciclo de utilización de discos (puras, sin UI) =====
import type { AppState, Catalogs, Disc, DiscReference, DiscStatus, InventoryMovement, MovementType } from '../models/types'
import type { Tone } from './labels'
import { fdate as fd } from './labels'

export const DISC_STATUS_LABEL: Record<DiscStatus, string> = {
  disponible: 'Disponible',
  en_uso: 'En utilización',
  retirado: 'Retirado',
  eliminado: 'Eliminado',
}
export const DISC_STATUS_TONE: Record<DiscStatus, Tone> = { disponible: 'ok', en_uso: 'brand', retirado: 'mute', eliminado: 'bad' }
export const ORIGIN_LABEL_DISC = {
  ingreso: 'Ingreso registrado',
  historico: 'Histórico (ingreso no documentado)',
  manual: 'Creado en verificación (ingreso no documentado)',
} as const
export const MOVE_LABEL: Record<MovementType, string> = {
  ingreso: 'Ingreso',
  entrega: 'Entrega',
  asignacion: 'Asignación de número',
  devolucion: 'Devolución y retiro',
  correccion: 'Corrección',
  importacion: 'Importación histórica',
}
export const MOVE_TONE: Record<MovementType, Tone> = {
  ingreso: 'ok',
  entrega: 'brand',
  asignacion: 'info',
  devolucion: 'mute',
  correccion: 'warn',
  importacion: 'info',
}

export const PENDING_NUMBER = 'Pendiente de asignar'
const nm = (l: { id: string; name: string }[], id?: string) => l.find((x) => x.id === id)?.name ?? ''

/** Nombre legible generado a partir de las características: «98×18 A2». */
export function referenceName(c: Pick<Catalogs, 'diameters' | 'thicknesses' | 'colors'>, r: Pick<DiscReference, 'diameter' | 'thickness' | 'color'>) {
  const dia = c.diameters.find((d) => d.id === r.diameter)
  const th = c.thicknesses.find((t) => t.id === r.thickness)
  const thMm = th?.mm ?? (th ? Number.parseInt(th.name, 10) : Number.NaN)
  const col = nm(c.colors, r.color)
  return `${dia?.mm ?? '?'}×${Number.isFinite(thMm) ? thMm : '?'} ${col || '?'}`.trim()
}
/** Descripción completa para distinguir referencias con igual tamaño y color: «98×18 A2 · Aidite ST». */
export function referenceFull(s: AppState, id?: string) {
  const r = s.catalogs.references.find((x) => x.id === id)
  if (!r) return '—'
  return `${r.name} · ${nm(s.catalogs.brands, r.brand)} ${nm(s.catalogs.discTypes, r.type)}`.trim()
}
export const referenceShort = (s: AppState, id?: string) => s.catalogs.references.find((x) => x.id === id)?.name ?? '—'

/** Etiqueta visible del disco: número (#252) o «Pendiente de asignar» (solo registros heredados). El identificador interno nunca se muestra. */
export const discNumber = (d?: Disc) => d?.number ?? PENDING_NUMBER
export const discLabelById = (s: AppState, id?: string | null) => {
  if (!id) return '—'
  const d = s.discs.find((x) => x.id === id)
  return d ? (d.number ?? PENDING_NUMBER) : '—'
}
/** Busca un disco por identificador interno o por número («252», «#252» o «ZR-00175»). */
export const findDisc = (s: AppState, key: string) => {
  const n = normalizeNumber(key)
  return s.discs.find((d) => d.id === key) ?? s.discs.find((d) => d.number === n)
}

/**
 * Normaliza un número de disco. Los números consecutivos se guardan como «#252»;
 * los identificadores alfanuméricos de registros históricos («ZR-00175») se conservan tal cual.
 */
export const normalizeNumber = (v: string) => {
  const t = v.trim().toUpperCase().replace(/\s+/g, '')
  const m = /^#?(\d+)$/.exec(t)
  // Sin ceros a la izquierda: se quitan aparte (una sola expresión con `0*(\d+)` retrocede en cadenas largas de ceros).
  return m ? `#${m[1].replace(/^0+(?=\d)/, '')}` : t
}
/** Números válidos para buscar o registrar en verificaciones: consecutivos (#252) o históricos (ZR-00175). */
export const NUMBER_RE = /^(#[1-9]\d{0,6}|[A-Z]{2,4}-?\d{3,6})$/
/** Números nuevos asignados por Camila: enteros positivos consecutivos. */
export const SEQ_RE = /^#[1-9]\d{0,6}$/
export const seqValue = (n?: string) => (n && SEQ_RE.test(n) ? Number.parseInt(n.slice(1), 10) : 0)

/** Siguiente número consecutivo sugerido (nunca reutiliza números existentes, incluidos los de discos retirados). */
export function nextDiscNumbers(s: AppState, count: number, skip: string[] = []) {
  const used = new Set([...(s.discs.map((d) => d.number).filter(Boolean) as string[]), ...skip])
  let n = Math.max(0, ...s.discs.map((d) => seqValue(d.number)), ...skip.map(seqValue))
  const out: string[] = []
  while (out.length < count) {
    n++
    const v = `#${n}`
    if (!used.has(v)) out.push(v)
  }
  return out
}

export function daysBetween(a?: string, b?: string) {
  if (!a || !b) return null
  return Math.round((new Date(b.slice(0, 10) + 'T12:00:00').getTime() - new Date(a.slice(0, 10) + 'T12:00:00').getTime()) / 864e5)
}

/** Unidades disponibles (en orden FIFO por fecha de ingreso). Uso interno: la interfaz solo muestra cantidades por referencia. */
export function availableUnits(s: AppState, referenceId?: string) {
  return s.discs
    .filter((d) => d.status === 'disponible' && (!referenceId || d.reference === referenceId))
    .sort((a, b) => (a.receivedAt ?? '').localeCompare(b.receivedAt ?? '') || a.id.localeCompare(b.id))
}
export function stockByReference(s: AppState) {
  const m = new Map<string, number>()
  s.catalogs.references.forEach((r) => m.set(r.id, 0))
  s.discs.forEach((d) => {
    if (d.status === 'disponible' && d.reference) m.set(d.reference, (m.get(d.reference) ?? 0) + 1)
  })
  return m
}

/** Validación de un número nuevo de disco: entero positivo, sin duplicados (tampoco números de discos retirados). */
export function numberError(s: AppState, number: string, selfId?: string) {
  const raw = number.trim().replace(/^#/, '')
  if (!raw) return 'El número de disco es obligatorio.'
  if (!/^\d+$/.test(raw) || Number.parseInt(raw, 10) < 1) return 'El número de disco debe ser un entero positivo (ej. 252).'
  const n = normalizeNumber(raw)
  if (!SEQ_RE.test(n)) return 'El número de disco debe ser un entero positivo de hasta 7 cifras.'
  const other = s.discs.find((d) => d.id !== selfId && d.number === n)
  if (other)
    return other.status === 'retirado' || other.status === 'eliminado'
      ? `El número ${n} perteneció a un disco ya retirado. Los números no se reutilizan.`
      : `El número ${n} ya está asignado a otro disco.`
  return null
}

// ---------- Stock mínimo ----------
export type StockState = 'disponible' | 'bajo' | 'agotado'
export const STOCK_LABEL: Record<StockState, string> = { disponible: 'Disponible', bajo: 'Stock bajo', agotado: 'Agotado' }
export const STOCK_TONE: Record<StockState, Tone> = { disponible: 'ok', bajo: 'warn', agotado: 'bad' }
export const minStockOf = (s: AppState, r?: DiscReference) => r?.minStock ?? s.settings.inventory.minStock ?? 0
export const stockState = (qty: number, min: number): StockState => (qty <= 0 ? 'agotado' : qty <= min ? 'bajo' : 'disponible')
/** Existencias por referencia con su mínimo y estado. */
export function stockLevels(s: AppState, includeInactive = false) {
  const stock = stockByReference(s)
  return s.catalogs.references
    .filter((r) => includeInactive || r.active)
    .map((r) => {
      const qty = stock.get(r.id) ?? 0
      const min = minStockOf(s, r)
      return { r, qty, min, state: stockState(qty, min) }
    })
}
/** Referencias activas que necesitan reposición (stock bajo o agotado). */
export const restockList = (s: AppState) =>
  stockLevels(s)
    .filter((x) => x.state !== 'disponible')
    .sort((a, b) => a.qty - b.qty || a.r.name.localeCompare(b.r.name))

/**
 * Regla de integración con fresados: los trabajos nuevos solo se asignan a discos en utilización.
 * Un disco retirado admite registros retrospectivos si la fecha de fresado corresponde a su periodo de utilización.
 */
export function millingCheck(s: AppState, discId: string, milledAt?: string): { error?: string; warning?: string } {
  const d = s.discs.find((x) => x.id === discId)
  if (!d) return {}
  const label = d.number ?? '(pendiente de asignar)'
  if (d.status === 'disponible') return { error: `El disco ${label} sigue en el inventario disponible. Registra primero su entrega.` }
  if (d.status === 'retirado' || d.status === 'eliminado') {
    const st = DISC_STATUS_LABEL[d.status].toLowerCase()
    if (!d.finishedAt)
      return { error: `El disco ${label} está ${st} sin fecha final registrada. Complétala en la ficha del disco antes de registrar trabajos retrospectivos.` }
    if (!milledAt) return { error: `El disco ${label} está ${st}. Para un registro retrospectivo indica la fecha real de fresado.` }
    const m = milledAt.slice(0, 10)
    if (m > d.finishedAt.slice(0, 10) || (d.deliveredAt && m < d.deliveredAt.slice(0, 10))) {
      return {
        error: `El disco ${label} se utilizó ${d.deliveredAt ? `del ${fd(d.deliveredAt)} ` : ''}hasta el ${fd(d.finishedAt)}. La fecha de fresado está fuera de ese periodo.`,
      }
    }
    return { warning: `Registro retrospectivo: el disco ${label} está ${st}, pero la fecha de fresado corresponde a su periodo de utilización.` }
  }
  if (milledAt && d.deliveredAt && milledAt.slice(0, 10) < d.deliveredAt.slice(0, 10))
    return { warning: `La fecha de fresado es anterior a la entrega del disco ${label} (${fd(d.deliveredAt)}). Verifica la fecha.` }
  return {}
}

export const movementsOf = (s: AppState, discId: string): InventoryMovement[] =>
  s.movements.filter((m) => m.discIds.includes(discId)).sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at))

/** Estadísticas de producción de un disco (no se estiman desgaste ni capacidad restante). */
export function discUsage(s: AppState, id: string) {
  const recs = s.records.filter((r) => r.discId === id && !r.voided)
  const reps = s.reprocesses.filter((r) => r.discId === id && !r.voided)
  const units = recs.reduce((a, r) => a + r.qty, 0) + reps.reduce((a, r) => a + r.qty, 0)
  const orders = [...new Set(recs.map((r) => r.orderId).filter(Boolean) as string[])]
  const last = [...recs.map((r) => r.milledAt ?? r.registeredAt), ...reps.map((r) => r.date)].sort((a, b) => a.localeCompare(b)).pop()
  return { recs, reps, units, jobs: recs.length + reps.length, orders, last }
}

/** Busca referencias que coinciden con un texto tipo «98x18 A2» (puede devolver varias: distintas marcas o tipos). */
export function matchReferences(s: AppState, text: string, brand?: string, type?: string) {
  const t = text.toLowerCase().replace(/\s+/g, ' ').replace(/[x×*]/g, '×').trim()
  const c = s.catalogs
  return c.references.filter((r) => {
    const n = r.name.toLowerCase()
    const okName = n === t || (r.code && r.code.toLowerCase() === text.toLowerCase().trim())
    if (!okName) return false
    if (brand && !nm(c.brands, r.brand).toLowerCase().startsWith(brand.toLowerCase().trim())) return false
    if (type && nm(c.discTypes, r.type).toLowerCase() !== type.toLowerCase().trim()) return false
    return true
  })
}
