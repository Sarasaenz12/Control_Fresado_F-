// ===== Formularios de corrección: fresados, reprocesos, discrepancias manuales y procedimientos (validaciones puras) =====
import type { AppState, MillingRecord, Order, OrderLine, Reprocess } from '../models/types'
import { millingCheck } from './inventory'
import { validQty } from './rules'

export type FormErrors = Record<string, string>

/** Corregir un fresado: cantidad entera positiva, disco válido para la fecha, motivo y algún cambio real. */
export function validateRecordCorrection(s: AppState, record: MillingRecord, v: { qty: string; disc: string; milledAt: string; reason: string }): FormErrors {
  const e: FormErrors = {}
  const q = +v.qty
  const milledAt = v.milledAt || undefined
  if (!Number.isInteger(q) || q < 1) e.qty = 'Ingresa una cantidad entera mayor que 0. Para eliminar el registro usa «Anular».'
  if (!s.discs.some((d) => d.id === v.disc)) e.disc = 'El disco no existe.'
  else if (v.disc !== record.discId || milledAt !== record.milledAt) {
    const chk = millingCheck(s, v.disc, milledAt)
    if (chk.error) e.disc = chk.error
  }
  if (v.reason.trim().length < 5) e.reason = 'El motivo es obligatorio (mínimo 5 caracteres).'
  if (q === record.qty && v.disc === record.discId && milledAt === record.milledAt) e.reason = 'No hay cambios para guardar.'
  return e
}

/** Órdenes que admiten reproceso: con algún fresado vigente. */
export const millingOrders = (s: AppState) => s.orders.filter((o) => s.records.some((r) => r.orderId === o.id && !r.voided))

/** Procedimientos de la orden que se pueden reprocesar: con unidades válidas. */
export const reprocessLines = (s: AppState, order?: Order) => order?.lines.filter((l) => validQty(s, l) > 0) ?? []

/** Reproceso: orden y procedimiento, cantidad hasta lo fresado, disco válido (si cambió), motivo, autorización y, al editar, por qué. */
export function validateReprocess(
  s: AppState,
  v: { order?: Order; line?: OrderLine; qty: string; disc: string; date: string; reason: string; auth: '' | 'si' | 'no'; why: string; edit?: Reprocess },
): FormErrors {
  const e: FormErrors = {}
  if (!v.order) e.order = 'Selecciona una orden con fresados registrados.'
  if (!v.line) e.line = 'Selecciona el procedimiento original.'
  const q = +v.qty
  if (!Number.isInteger(q) || q < 1) e.qty = 'Cantidad entera mayor que 0.'
  else if (v.line && q > validQty(s, v.line)) e.qty = `No puede superar las ${validQty(s, v.line)} unidades fresadas del procedimiento original.`
  if (!s.discs.some((d) => d.id === v.disc)) e.disc = 'Selecciona el disco usado en el reproceso.'
  else if (!v.edit || v.disc !== v.edit.discId) {
    const chk = millingCheck(s, v.disc, v.date)
    if (chk.error) e.disc = chk.error
  }
  if (!v.reason) e.reason = 'Selecciona el motivo.'
  if (!v.auth) e.auth = 'Indica si se autorizó el fresado.'
  if (v.edit && v.why.trim().length < 5) e.why = 'Indica el motivo de la modificación.'
  return e
}

/** Procedimientos donde se puede registrar una discrepancia manual: autorizados y que requieren fresado. */
export const discrepancyLines = (s: AppState, o: Order) =>
  o.lines.filter((l) => l.authStatus === 'autorizado' && s.catalogs.procedures.find((p) => p.id === l.procedure)?.requiresMilling)

/** Discrepancia manual: procedimiento elegido y descripción de al menos 5 caracteres. */
export const validateManualDiscrepancy = (line: OrderLine | undefined, notes: string) =>
  !line || notes.trim().length < 5 ? 'Selecciona el procedimiento y describe la inconsistencia.' : null

/** Editar un procedimiento: autorizadas entre 0 y las solicitadas, al menos 1 si está autorizado, y motivo. */
export function validateLineEdit(d: OrderLine, reason: string): string | null {
  if (d.requested < 1 || d.authorized < 0 || d.authorized > d.requested)
    return 'Las cantidades no son válidas: autorizadas debe estar entre 0 y las solicitadas.'
  if (d.authStatus === 'autorizado' && d.authorized < 1) return 'Un procedimiento autorizado debe tener al menos 1 unidad autorizada.'
  if (reason.trim().length < 5) return 'Indica el motivo de la modificación.'
  return null
}

/** Lo que se guarda al editar un procedimiento: sin autorización, 0 unidades autorizadas. */
export const lineEditPayload = (d: OrderLine): OrderLine => ({ ...d, authorized: d.authStatus === 'autorizado' ? d.authorized : 0 })
