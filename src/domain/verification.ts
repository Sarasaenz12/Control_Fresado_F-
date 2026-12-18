// ===== Verificación de fresados: cálculo, validaciones y avisos del flujo (puros) =====
import type { AppState, Order, OrderLine } from '../models/types'
import { lineRecords, orderStatus, requiresMilling, validQty } from './rules'
import { millingCheck } from './inventory'
import { today } from './labels'

/** Cómo se fresó el procedimiento: un disco, varios, o todavía no. */
export type VerifyMode = 'uno' | 'varios' | 'ninguno'
/** Una fila del formulario: disco y unidades fresadas con él. */
export interface VerifyEntry {
  key: number
  disc: string
  qty: number
}

/** Lo autorizado que falta por fresar, nunca negativo. */
export const remainingQty = (s: AppState, l: OrderLine) => Math.max(l.authorized - validQty(s, l), 0)

/** Por qué un procedimiento no se puede verificar ('' si se puede). */
export function lineBlockReason(s: AppState, l: OrderLine): string {
  if (!requiresMilling(s, l.procedure)) return 'No requiere fresado'
  if (l.authStatus === 'pendiente_cotizacion') return 'Pendiente de cotización: no autorizado aún'
  if (l.authStatus === 'rechazado') return 'Procedimiento rechazado'
  return ''
}

/** Cálculo automático y validaciones de una verificación antes de guardarla. */
export function assessVerification(
  s: AppState,
  line: OrderLine,
  entries: VerifyEntry[],
  { mode, milledAt, dupOk, day = today() }: { mode: VerifyMode; milledAt?: string; dupOk: boolean; day?: string },
) {
  const prev = validQty(s, line)
  const prevRecs = lineRecords(s, line)
  const used = mode === 'ninguno' ? [] : entries
  const thisQty = used.reduce((a, e) => a + (e.qty > 0 ? e.qty : 0), 0)
  const totalValid = prev + thisQty
  const diff = totalValid - line.authorized
  const discIds = used.map((e) => e.disc).filter(Boolean)
  const discs = discIds.map((id) => s.discs.find((d) => d.id === id)!).filter(Boolean)
  const areas = new Set([...discs.map((d) => d.area), ...prevRecs.map((r) => s.discs.find((d) => d.id === r.discId)?.area)].filter(Boolean))
  const repeated = discIds.length !== new Set(discIds).size
  const matMismatch = line.material ? discs.filter((d) => d.material !== line.material) : []
  const duplicate = used.some((e) => prevRecs.some((r) => r.discId === e.disc && r.qty === e.qty && r.registeredAt.slice(0, 10) === day))
  const checks = used.filter((e) => e.disc).map((e) => millingCheck(s, e.disc, milledAt))
  const warnings = checks.map((c) => c.warning).filter(Boolean) as string[]
  const errors: string[] = []
  if (mode !== 'ninguno') {
    if (used.some((e) => !e.disc)) errors.push('Indica el número de disco de cada fila (o créalo si es nuevo).')
    if (used.some((e) => e.qty < 0)) errors.push('No se permiten cantidades negativas.')
    if (used.some((e) => e.qty === 0)) errors.push('Cada disco debe tener al menos 1 unidad fresada.')
    if (repeated) errors.push('Hay discos repetidos: combina sus cantidades en una sola fila.')
    checks.forEach((c) => c.error && errors.push(c.error))
    if (duplicate && !dupOk) errors.push('Posible registro duplicado: ya existe hoy un registro idéntico para este procedimiento.')
  }
  return { prev, prevRecs, used, thisQty, totalValid, diff, discIds, areas, matMismatch, duplicate, warnings, errors }
}

/** Resultado que anticipa el panel de cálculo. */
export function verificationResult(mode: VerifyMode, diff: number): { tone: 'info' | 'ok' | 'bad'; text: string } {
  if (mode === 'ninguno') return { tone: 'info', text: 'Resultado: sigue pendiente' }
  if (diff === 0) return { tone: 'ok', text: 'Resultado: verificación completa' }
  return { tone: 'bad', text: `Resultado: ${diff < 0 ? `faltan ${-diff}` : `sobran ${diff}`} u. → se registrará una discrepancia` }
}

/** Filas al cambiar de modo: «varios» abre una segunda fila; «uno» junta todas las unidades en la primera. */
export function changeMode(entries: VerifyEntry[], mode: VerifyMode, newKey: number): VerifyEntry[] {
  if (mode === 'varios' && entries.length < 2) return [...entries, { key: newKey, disc: '', qty: 0 }]
  if (mode === 'uno') return [{ ...entries[0], qty: entries.reduce((a, e) => a + e.qty, 0) }]
  return entries
}

/** Órdenes con algo por verificar, filtradas por número de orden o nombre del paciente. */
export function verifiableOrders(s: AppState, q: string): Order[] {
  const text = q.toLowerCase()
  const patient = (id: string) => (s.patients.find((p) => p.id === id)?.name ?? id).toLowerCase()
  return s.orders.filter(
    (o) => ['pendiente', 'parcial', 'discrepancias'].includes(orderStatus(s, o)) && (!q || o.id.includes(q) || patient(o.patient).includes(text)),
  )
}
