// ===== Reglas de negocio puras (sin UI) =====
import type { AppState, Discrepancy, LineStatus, Order, OrderLine, VerificationStatus, MillingRecord } from '../models/types'

export const requiresMilling = (s: AppState, procId: string) => s.catalogs.procedures.find((p) => p.id === procId)?.requiresMilling ?? true

export const activeRecords = (s: AppState) => s.records.filter((r) => !r.voided)
export const activeReprocesses = (s: AppState) => s.reprocesses.filter((r) => !r.voided)

export const lineRecords = (s: AppState, line: OrderLine) => s.records.filter((r) => r.lineId === line.id && !r.voided)
/** Unidades válidas: solo registros de verificación (los reprocesos no suman). */
export const validQty = (s: AppState, line: OrderLine) => lineRecords(s, line).reduce((a, r) => a + r.qty, 0)
/** Unidades físicas: verificación + reprocesos. */
export const physicalQty = (s: AppState, line: OrderLine) =>
  validQty(s, line) + s.reprocesses.filter((x) => x.lineId === line.id && !x.voided).reduce((a, x) => a + x.qty, 0)

export const isMillable = (s: AppState, line: OrderLine) => line.authStatus === 'autorizado' && requiresMilling(s, line.procedure)

export function lineStatus(s: AppState, line: OrderLine): LineStatus {
  if (!requiresMilling(s, line.procedure)) return 'no_requiere'
  if (line.authStatus === 'rechazado') return 'rechazado'
  if (line.authStatus === 'pendiente_cotizacion') return 'pendiente_cotizacion'
  const recs = lineRecords(s, line)
  if (!recs.length) return 'pendiente'
  const v = validQty(s, line)
  const openManual = s.discrepancies.some((d) => d.lineId === line.id && d.status === 'abierta')
  if (v !== line.authorized || openManual) return 'discrepancia'
  return 'verificado'
}

export function orderStatus(s: AppState, o: Order): VerificationStatus {
  const sts = o.lines.map((l) => lineStatus(s, l))
  if (sts.every((x) => x === 'no_requiere' || x === 'rechazado')) return 'no_requiere'
  if (sts.includes('discrepancia') || s.discrepancies.some((d) => d.orderId === o.id && d.status === 'abierta')) return 'discrepancias'
  const millable = sts.filter((x) => x === 'pendiente' || x === 'verificado')
  const verified = sts.filter((x) => x === 'verificado').length
  const pendingQuote = sts.includes('pendiente_cotizacion')
  if (!pendingQuote && millable.length > 0 && verified === millable.length) return 'completa'
  if (verified > 0) return 'parcial'
  return 'pendiente'
}

export function orderProgress(s: AppState, o: Order) {
  const lines = o.lines.filter((l) => requiresMilling(s, l.procedure) && l.authStatus !== 'rechazado')
  const requested = o.lines.reduce((a, l) => a + l.requested, 0)
  const authorized = lines.filter((l) => l.authStatus === 'autorizado').reduce((a, l) => a + l.authorized, 0)
  const valid = lines.reduce((a, l) => a + validQty(s, l), 0)
  const physical = lines.reduce((a, l) => a + physicalQty(s, l), 0)
  const quoting = o.lines.filter((l) => l.authStatus === 'pendiente_cotizacion').length
  const millable = o.lines.filter((l) => isMillable(s, l))
  const verifiedLines = millable.filter((l) => lineStatus(s, l) === 'verificado').length
  const pct = millable.length ? Math.round((verifiedLines / millable.length) * 100) : 100
  return { requested, authorized, valid, physical, quoting, verifiedLines, totalLines: millable.length, pct }
}

/** Crea / actualiza / resuelve automáticamente las discrepancias de cantidad. */
export function reconcileDiscrepancies(s: AppState, now: string): AppState {
  let discs = [...s.discrepancies]
  const audit = [...s.audit]
  let n = discs.length
  for (const o of s.orders) {
    for (const l of o.lines) {
      const open = discs.find((d) => d.lineId === l.id && d.status === 'abierta' && d.auto)
      const hasRecs = lineRecords(s, l).length > 0
      // Pendientes de cotización, rechazados o sin fresado no generan discrepancias
      if (!isMillable(s, l) || !hasRecs) {
        if (open)
          discs = discs.map((d) =>
            d === open ? { ...d, status: 'resuelta', resolvedAt: now, resolution: 'Cerrada: el procedimiento ya no requiere verificación.' } : d,
          )
        continue
      }
      const v = validQty(s, l)
      if (v === l.authorized) {
        if (open) {
          discs = discs.map((d) =>
            d === open
              ? {
                  ...d,
                  milled: v,
                  status: 'resuelta',
                  resolvedAt: now,
                  resolution: 'Resuelta automáticamente: las unidades válidas coinciden con las autorizadas.',
                }
              : d,
          )
          audit.push({
            id: 'E' + Date.now().toString(36) + n++,
            at: now,
            type: 'discrepancia',
            title: `Discrepancia resuelta automáticamente (${o.id})`,
            orderId: o.id,
          })
        }
        continue
      }
      const type = v < l.authorized ? 'faltante' : 'excedente'
      if (open) {
        if (open.milled !== v || open.type !== type || open.authorized !== l.authorized)
          discs = discs.map((d) => (d === open ? { ...d, milled: v, type, authorized: l.authorized } : d))
      } else {
        const d: Discrepancy = {
          id: 'X' + String(++n).padStart(4, '0') + Date.now().toString(36).slice(-3),
          orderId: o.id,
          lineId: l.id,
          type,
          authorized: l.authorized,
          milled: v,
          detectedAt: now,
          status: 'abierta',
          auto: true,
        }
        discs.push(d)
        audit.push({
          id: 'E' + Date.now().toString(36) + n,
          at: now,
          type: 'discrepancia',
          title: `Discrepancia detectada: ${type === 'faltante' ? `faltan ${l.authorized - v}` : `sobran ${v - l.authorized}`} u.`,
          orderId: o.id,
        })
      }
    }
  }
  return { ...s, discrepancies: discs, audit }
}

export const diffLabel = (authorized: number, milled: number) => {
  const d = milled - authorized
  return d === 0 ? '0' : d > 0 ? `+${d}` : String(d)
}

export function discAreaWarning(s: AppState, discIds: string[]) {
  const areas = new Set(discIds.map((id) => s.discs.find((d) => d.id === id)?.area).filter(Boolean))
  return areas.size > 1
}

export const recordsOfDisc = (s: AppState, discId: string): MillingRecord[] => s.records.filter((r) => r.discId === discId && !r.voided)
