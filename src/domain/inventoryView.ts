// ===== Pantalla de inventario: filtros, existencias, discos en uso y retirados, movimientos y facturas (puros) =====
import type { AppState, Disc, Filters, PurchaseInvoice } from '../models/types'
import { PENDING_NUMBER, type StockState, daysBetween, discUsage, referenceFull, stockLevels } from './inventory'

export type StockFilter = 'todas' | StockState | 'reponer'
type Level = ReturnType<typeof stockLevels>[number]

const name = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name ?? '—'

/** La fecha cae dentro del periodo (límites inclusivos); sin fecha, nunca. */
export const inPeriod = (date: string | undefined, f: Filters) => !!date && (!f.from || date >= f.from) && (!f.to || date <= f.to)

/** Aplica los filtros del inventario a un disco (características propias o, para el tipo, las de su referencia). */
export function discMatches(s: AppState, d: Disc, f: Filters) {
  const r = s.catalogs.references.find((x) => x.id === d.reference)
  return (
    (!f.material || d.material === f.material) &&
    (!f.brand || d.brand === f.brand) &&
    (!f.color || d.color === f.color) &&
    (!f.thickness || d.thickness === f.thickness) &&
    (!f.dtype || (d.type ?? r?.type) === f.dtype) &&
    (!f.reference || d.reference === f.reference) &&
    (!f.area || d.area === f.area)
  )
}

/** Búsqueda de discos ya normalizada (ver `normalizeQuery`): número sin «#», referencia, material o quien lo recibió. */
export function discMatchesText(s: AppState, d: Disc, tq: string) {
  if (!tq) return true
  return [(d.number ?? PENDING_NUMBER).replace(/^#/, ''), referenceFull(s, d.reference), name(s.catalogs.materials, d.material), d.deliveredTo ?? '']
    .join(' ')
    .toLowerCase()
    .includes(tq)
}

/** Un estado de existencias cumple el filtro: «reponer» agrupa stock bajo y agotado. */
export const matchesStock = (state: StockState, filter: StockFilter) => filter === 'todas' || (filter === 'reponer' ? state !== 'disponible' : state === filter)

const STOCK_RANK: Record<StockState, number> = { agotado: 0, bajo: 1, disponible: 2 }

/** Filas de existencias por referencia: filtro de estado y búsqueda; agotadas primero, luego bajas, luego por nombre. */
export function stockRows(s: AppState, levels: Level[], tq: string, filter: StockFilter) {
  return levels
    .filter((x) => matchesStock(x.state, filter))
    .filter(({ r }) => !tq || [r.name, referenceFull(s, r.id), r.code ?? '', name(s.catalogs.materials, r.material)].join(' ').toLowerCase().includes(tq))
    .sort((a, b) => STOCK_RANK[a.state] - STOCK_RANK[b.state] || a.r.name.localeCompare(b.r.name))
}

/** Indicadores de la cabecera del inventario. */
export function inventoryKpis(levels: Level[], discs: Disc[]) {
  return {
    disponibles: levels.reduce((a, x) => a + x.qty, 0),
    uso: discs.filter((d) => d.status === 'en_uso').length,
    retirados: discs.filter((d) => d.status === 'retirado' || d.status === 'eliminado').length,
    bajo: levels.filter((x) => x.state === 'bajo').length,
    agotado: levels.filter((x) => x.state === 'agotado').length,
  }
}

/** Movimientos del periodo y la referencia; los que tocan discos, si alguno cumple las características. El más reciente primero. */
export function filterMovements(s: AppState, f: Filters) {
  const fc: Filters = { ...f, from: undefined, to: undefined }
  return s.movements
    .filter((m) => {
      if (!inPeriod(m.date, f)) return false
      if (fc.reference && m.reference !== fc.reference) return false
      const ds = m.discIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
      return ds.length === 0 || ds.some((d) => discMatches(s, d, fc))
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))
}

/** Discos en utilización con su uso y los días desde la entrega; el entregado más recientemente primero. */
export function inUseRows(s: AppState, rows: Disc[], todayIso: string) {
  return rows
    .map((d) => ({ d, u: discUsage(s, d.id), days: daysBetween(d.deliveredAt, todayIso) }))
    .sort((a, b) => (b.d.deliveredAt ?? '').localeCompare(a.d.deliveredAt ?? ''))
}

/** Discos retirados con su uso y la duración de utilización; el terminado más recientemente primero. */
export function retiredRows(s: AppState, rows: Disc[]) {
  return rows
    .map((d) => ({ d, u: discUsage(s, d.id), days: daysBetween(d.deliveredAt, d.finishedAt) }))
    .sort((a, b) => (b.d.finishedAt ?? '').localeCompare(a.d.finishedAt ?? ''))
}

/** Facturas de compra del periodo (y de la referencia, si se filtra); la más reciente primero. */
export function filterInvoices(s: AppState, f: Filters) {
  return s.invoices
    .filter((i) => inPeriod(i.date, f) && (!f.reference || i.lines.some((l) => l.reference === f.reference)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

/** Discos de una factura, cuántos hay en cada estado (sin ceros) y los que ya salieron de bodega. */
export function invoiceSummary(s: AppState, inv: PurchaseInvoice) {
  const units = inv.unitIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
  const counts = (['disponible', 'en_uso', 'retirado', 'eliminado'] as const)
    .map((st) => [st, units.filter((u) => u.status === st).length] as const)
    .filter(([, n]) => n > 0)
  return { units, counts, numbered: units.filter((u) => u.status !== 'disponible') }
}
