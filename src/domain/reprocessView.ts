// ===== Pantalla de reprocesos: filtros, indicadores y resultado de cada reproceso (puros) =====
import type { AppState, Filters, Reprocess } from '../models/types'

/** Orden y procedimiento original del reproceso (si existen). */
export function reprocessLine(s: AppState, r: Reprocess) {
  const o = s.orders.find((x) => x.id === r.orderId)
  return { o, l: o?.lines.find((x) => x.id === r.lineId) }
}

/** Reprocesos por autorización del fresado, periodo, disco (área y material) y procedimiento original; los más recientes primero. */
export function filterReprocesses(s: AppState, f: Filters, auth: '' | 'si' | 'no'): Reprocess[] {
  return s.reprocesses
    .filter((r) => {
      const d = s.discs.find((x) => x.id === r.discId)
      const { l } = reprocessLine(s, r)
      const day = r.date.slice(0, 10)
      return (
        (!auth || (auth === 'si') === !!r.millingAuthorized) &&
        (!f.from || day >= f.from) &&
        (!f.to || day <= f.to) &&
        (!f.area || d?.area === f.area) &&
        (!f.material || d?.material === f.material) &&
        (!f.procedure || l?.procedure === f.procedure)
      )
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Indicadores sin los anulados: reprocesos, unidades, tasa sobre las unidades físicas fresadas y pendientes de verificar. */
export function reprocessStats(list: Reprocess[], physical: number) {
  const live = list.filter((r) => !r.voided)
  const units = live.reduce((a, r) => a + r.qty, 0)
  return {
    count: live.length,
    units,
    rate: `${physical ? ((units / physical) * 100).toFixed(1) : 0}%`,
    pending: live.filter((r) => r.result === 'pendiente').length,
  }
}

const RESULT = {
  valido: { tone: 'ok', label: 'Válido' },
  no_valido: { tone: 'bad', label: 'No válido' },
  pendiente: { tone: 'warn', label: 'Pendiente' },
} as const

/** Resultado visible del reproceso: anulado, válido, no válido o pendiente. */
export function reprocessResult(r: Reprocess): { tone: 'mute' | 'ok' | 'bad' | 'warn'; label: string } {
  return r.voided ? { tone: 'mute', label: 'Anulado' } : RESULT[r.result]
}
