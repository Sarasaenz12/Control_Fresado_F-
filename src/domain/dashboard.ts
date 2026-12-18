// ===== Inicio: órdenes del periodo, resumen de estados, reposición y reparto de pendientes (puros) =====
import type { AppState, Filters, Order } from '../models/types'
import { orderStatus } from './rules'
import { clientOf } from './names'
import { total } from './analytics'

/** Órdenes creadas en el periodo y que cumplen área, procedimiento y material. */
export function ordersMatching(s: AppState, f: Filters): Order[] {
  return s.orders.filter((o) => {
    const d = o.createdAt.slice(0, 10)
    if (f.from && d < f.from) return false
    if (f.to && d > f.to) return false
    if (f.area && clientOf(s, o.client)?.area !== f.area) return false
    if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
    if (f.material && !o.lines.some((l) => l.material === f.material)) return false
    return true
  })
}

/** Conteo de estados del periodo y órdenes por verificar (pendientes o parciales), las más recientes primero. */
export function dashboardSummary(s: AppState, f: Filters) {
  const st = ordersMatching(s, f).map((o) => ({ o, st: orderStatus(s, o) }))
  const count = (x: string) => st.filter((y) => y.st === x).length
  return {
    pending: st
      .filter((x) => x.st === 'pendiente' || x.st === 'parcial')
      .map((x) => x.o)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    pendiente: count('pendiente'),
    parcial: count('parcial'),
    discrepancias: count('discrepancias'),
    physical: total(s, 'physical', f),
  }
}

/** Saludo según la hora del día. */
export const greeting = (hour: number) => (hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches')

/** Tono e indicación del indicador de reposición. */
export function restockSummary(count: number, out: number): { tone: 'ok' | 'warn' | 'bad'; hint: string } {
  if (!count) return { tone: 'ok', hint: 'Existencias suficientes' }
  return { tone: out ? 'bad' : 'warn', hint: `${out} agotada(s) · ${count - out} con stock bajo` }
}

/** Filas visibles por sección de Pendientes: al menos una cada una; el espacio que sobra da una más a las más urgentes. */
export function rowsPerSection(counts: number[], max = 6): number[] {
  let left = max - counts.length
  return counts.map((n) => {
    const extra = Math.max(0, Math.min(left, n - 1, 1))
    left -= extra
    return 1 + extra
  })
}
