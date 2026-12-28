// ===== Orden creada a mano contra el servidor (puro) =====
// Las órdenes de laboratorio llegan solas desde la hoja; las de clínica (o cualquiera que falte) las crea Camila a mano
// (P9d). El área es obligatoria y sin valor por defecto, y los procedimientos nacen autorizados (P9a/P9c): lo que esté
// para cotizar se marca después en la ficha. La unidad es la pieza fresada, no el diente (P5).
// Aquí se valida igual que el servidor para avisar en el campo; el número repetido lo decide el servidor.
import type { OrderAreaApi, OrderPriorityApi } from './orderListApi'

export interface ProcedureDraft {
  workType: string
  pieces: string
  /** Dientes como los dice la orden (`22,23`); opcional, no se completan. */
  teeth: string
  color: string
}

export interface OrderDraft {
  number: string
  /** Ficha elegida en la lista de clientes; vacío = aún no se elige. */
  clientId: string
  area: OrderAreaApi | ''
  priority: OrderPriorityApi
  procedures: ProcedureDraft[]
}

/** Un trabajo como lo recibe el servidor: lo opcional vacío no se envía. */
export interface WorkBody {
  workType: string
  pieces: number
  teeth?: string
  color?: string
}

export interface CreateOrderBody {
  number: string
  clientId: string
  area: OrderAreaApi
  priority: OrderPriorityApi
  procedures: WorkBody[]
}

/** Errores por campo; los de un procedimiento van como `procedures.<i>.<campo>`. */
export type OrderErrors = Record<string, string>

export const emptyProcedureDraft = (): ProcedureDraft => ({ workType: '', pieces: '1', teeth: '', color: '' })
export const emptyOrderDraft = (): OrderDraft => ({ number: '', clientId: '', area: '', priority: 'NORMAL', procedures: [emptyProcedureDraft()] })

// Entero de 1 a 999, o `null` si el texto no lo es.
const pieces = (text: string) => (/^\d+$/.test(text.trim()) && +text >= 1 && +text <= 999 ? +text : null)

// Texto obligatorio u opcional con largo máximo: devuelve el valor recortado y anota el error si lo hay.
function text(value: string, max: number, errors: OrderErrors, key: string, required?: string) {
  const v = value.trim()
  if (!v && required) errors[key] = required
  else if (v.length > max) errors[key] = `Máximo ${max} caracteres.`
  return v
}

// Un trabajo del formulario; `i` es su lugar, para nombrar el campo que tiene el error.
function readWork(p: ProcedureDraft, i: number, errors: OrderErrors): WorkBody {
  const key = (f: string) => `procedures.${i}.${f}`
  const workType = text(p.workType, 120, errors, key('workType'), 'Escribe el procedimiento.')
  const n = pieces(p.pieces)
  if (n === null) errors[key('pieces')] = 'Un número entero de 1 a 999.'
  const teeth = text(p.teeth, 120, errors, key('teeth'))
  const color = text(p.color, 60, errors, key('color'))
  // Los opcionales vacíos no se envían (el servidor exige al menos un carácter si vienen).
  return { workType, pieces: n!, ...(teeth && { teeth }), ...(color && { color }) }
}

/** Un solo trabajo, al agregarlo o cambiarlo en una orden ya creada. */
export function workBody(p: ProcedureDraft): { ok: true; body: WorkBody } | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = {}
  const body = readWork(p, 0, errors)
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, body }
}

/** Un trabajo ya guardado, listo para cambiarlo en el formulario. */
export const workDraft = (p: { workType: string; pieces: number; teeth: string | null; color: string | null }): ProcedureDraft => ({
  workType: p.workType,
  pieces: String(p.pieces),
  teeth: p.teeth ?? '',
  color: p.color ?? '',
})

export function createOrderBody(d: OrderDraft): { ok: true; body: CreateOrderBody } | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = {}
  const number = d.number.trim()
  if (!number || number.length > 10) errors.number = 'De 1 a 10 caracteres.'
  if (!d.clientId) errors.clientId = 'Elige el cliente de la lista o agrégalo.'
  if (!d.area) errors.area = 'Elige laboratorio o clínica.'
  if (!d.procedures.length) errors.procedures = 'Agrega al menos un procedimiento.'
  if (d.procedures.length > 50) errors.procedures = 'Máximo 50 procedimientos.'
  const procedures = d.procedures.map((p, i) => readWork(p, i, errors))
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, body: { number, clientId: d.clientId, area: d.area as OrderAreaApi, priority: d.priority, procedures } }
}

/** Total de piezas pedidas mientras se llena el formulario (las que aún no son número no cuentan). */
export const totalPieces = (procedures: ProcedureDraft[]) => procedures.reduce((t, p) => t + (pieces(p.pieces) ?? 0), 0)
