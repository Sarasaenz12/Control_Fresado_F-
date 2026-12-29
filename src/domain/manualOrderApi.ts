// ===== Orden creada a mano contra el servidor (puro) =====
// Las órdenes de laboratorio llegan solas desde la hoja; las de clínica (o cualquiera que falte) las crea Camila a mano
// (P9d). El área es obligatoria y sin valor por defecto, y los procedimientos nacen autorizados (P9a/P9c): lo que esté
// para cotizar se marca después en la ficha. La unidad es la pieza fresada, no el diente (P5).
// Aquí se valida igual que el servidor para avisar en el campo; el número repetido lo decide el servidor.
import { asksAbout, asksColor, type ProductQuestions, type WorkAnswers } from '../shared/questions'
import { parseTeeth } from '../shared/teeth'
import { questionsFor, type CatalogProcedure } from './orderCatalog'
import type { OrderAreaApi, OrderPriorityApi } from './orderListApi'

export interface ProcedureDraft {
  workType: string
  pieces: string
  /** Dientes como los dice la orden (`22,23`); opcional, no se completan. */
  teeth: string
  color: string
  answers: WorkAnswers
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
  answers?: WorkAnswers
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

export const emptyProcedureDraft = (): ProcedureDraft => ({ workType: '', pieces: '1', teeth: '', color: '', answers: {} })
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

/** Lo que se pregunta además de dientes, color y piezas. Las indicaciones se pueden escribir siempre. */
export type AnswerTopic = 'mounting' | 'shade' | 'design' | 'anodizing' | 'bicolor' | 'implantInfo' | 'scanBody' | 'date'
const FIELD_OF = {
  mounting: 'mounting',
  shade: 'colorPending',
  design: 'waitsForDesign',
  anodizing: 'anodizing',
  bicolor: 'secondAnodizing',
  implantInfo: 'implantInfo',
  scanBody: 'scanBody',
  date: 'preferredDate',
} as const

/** Lo pregunta su producto; si no se sabe cuál es, solo sale lo que ya tenía respuesta. */
export const showsTopic = ({ answers }: ProcedureDraft, topic: AnswerTopic, questions?: ProductQuestions) =>
  questions ? (topic === 'shade' ? asksColor(questions) : asksAbout(questions, topic)) : answers[FIELD_OF[topic]] !== undefined

/** Las respuestas que siguen valiendo: sin lo vacío, lo de otro producto ni lo de dientes que ya no están. */
function relevantAnswers(p: ProcedureDraft, questions?: ProductQuestions): WorkAnswers {
  const { mounting, colorPending, waitsForDesign, anodizing, secondAnodizing, implantInfo, preferredDate } = p.answers
  const asked = (topic: AnswerTopic) => showsTopic(p, topic, questions)
  const implantTeeth = mounting === 'BOTH' ? implantTeethOf(p) : []
  const notes = p.answers.notes?.trim()
  const scanBody = p.answers.scanBody?.trim()
  return {
    ...(mounting && asked('mounting') && { mounting }),
    ...(implantTeeth.length > 0 && asked('mounting') && { implantTeeth }),
    ...(colorPending && !p.color && asked('shade') && { colorPending }),
    ...(waitsForDesign && asked('design') && { waitsForDesign }),
    ...(anodizing && asked('anodizing') && { anodizing }),
    ...(anodizing && secondAnodizing && asked('bicolor') && { secondAnodizing }),
    ...(implantInfo && asked('implantInfo') && { implantInfo }),
    ...(scanBody && asked('scanBody') && { scanBody }),
    ...(preferredDate && asked('date') && { preferredDate }),
    ...(notes && { notes }),
  }
}

/**
 * Los dientes escritos uno por uno; null = no se sabe cuáles son. Un tramo no se completa, igual que al cobrar: «11-13»
 * puede ser un puente de dos.
 */
export function listedTeeth(text: string): number[] | null {
  const { teeth, unknown } = parseTeeth(text)
  return /[-–]/.test(text) || unknown.length ? null : teeth
}

/** Los marcados sobre implante que siguen entre sus dientes. Si no se sabe cuáles son sus dientes, no se quita ninguno. */
export function implantTeethOf({ teeth, answers: { implantTeeth = [] } }: ProcedureDraft): number[] {
  const listed = listedTeeth(teeth)
  return listed ? implantTeeth.filter((t) => listed.includes(t)) : implantTeeth
}

/** Al escribir los dientes las piezas se cuentan solas, una por diente. Los apoyos no: en un diente pueden ir dos. */
export function withTeeth(p: ProcedureDraft, teeth: string, questions?: ProductQuestions): ProcedureDraft {
  const count = listedTeeth(teeth)?.length
  const counts = questions && questions !== 'SUPPORT' && asksAbout(questions, 'teeth') && count
  return { ...p, teeth, ...(counts && { pieces: String(count) }) }
}

// Un trabajo del formulario; `i` es su lugar, para nombrar el campo que tiene el error.
function readWork(p: ProcedureDraft, i: number, errors: OrderErrors, questions?: ProductQuestions): WorkBody {
  const key = (f: string) => `procedures.${i}.${f}`
  const workType = text(p.workType, 120, errors, key('workType'), 'Escribe el procedimiento.')
  const n = pieces(p.pieces)
  if (n === null) errors[key('pieces')] = 'Un número entero de 1 a 999.'
  const teeth = text(p.teeth, 120, errors, key('teeth'))
  const color = text(p.color, 60, errors, key('color'))
  const answers = relevantAnswers({ ...p, color }, questions)
  if ((answers.notes?.length ?? 0) > 500) errors[key('notes')] = 'Máximo 500 caracteres.'
  // Los opcionales vacíos no se envían (el servidor exige al menos un carácter si vienen).
  return { workType, pieces: n!, ...(teeth && { teeth }), ...(color && { color }), ...(Object.keys(answers).length && { answers }) }
}

/** Un solo trabajo, al agregarlo o cambiarlo en una orden ya creada. */
export function workBody(p: ProcedureDraft, catalog?: CatalogProcedure[]): { ok: true; body: WorkBody } | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = {}
  const body = readWork(p, 0, errors, questionsFor(catalog, p.workType))
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, body }
}

/** Un trabajo ya guardado, listo para cambiarlo en el formulario. */
export const workDraft = (p: {
  workType: string
  pieces: number
  teeth: string | null
  color: string | null
  answers?: WorkAnswers | null
}): ProcedureDraft => ({
  workType: p.workType,
  pieces: String(p.pieces),
  teeth: p.teeth ?? '',
  color: p.color ?? '',
  answers: p.answers ?? {},
})

export function createOrderBody(d: OrderDraft, catalog?: CatalogProcedure[]): { ok: true; body: CreateOrderBody } | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = {}
  const number = d.number.trim()
  if (!number || number.length > 10) errors.number = 'De 1 a 10 caracteres.'
  if (!d.clientId) errors.clientId = 'Elige el cliente de la lista o agrégalo.'
  if (!d.area) errors.area = 'Elige laboratorio o clínica.'
  if (!d.procedures.length) errors.procedures = 'Agrega al menos un procedimiento.'
  if (d.procedures.length > 50) errors.procedures = 'Máximo 50 procedimientos.'
  const procedures = d.procedures.map((p, i) => readWork(p, i, errors, questionsFor(catalog, p.workType)))
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, body: { number, clientId: d.clientId, area: d.area as OrderAreaApi, priority: d.priority, procedures } }
}

/** Total de piezas pedidas mientras se llena el formulario (las que aún no son número no cuentan). */
export const totalPieces = (procedures: ProcedureDraft[]) => procedures.reduce((t, p) => t + (pieces(p.pieces) ?? 0), 0)
