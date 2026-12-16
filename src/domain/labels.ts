import type { AuditType, AuthStatus, DiscrepancyType, LineStatus, OrderOrigin, PaymentStatus, ReviewIssue, VerificationStatus } from '../models/types'

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute' | 'brand'

export const VERIF_LABEL: Record<VerificationStatus, string> = {
  pendiente: 'Pendiente de verificar',
  parcial: 'Parcialmente completa',
  discrepancias: 'Con discrepancias',
  completa: 'Completa',
  no_requiere: 'No requiere fresado',
}
export const VERIF_TONE: Record<VerificationStatus, Tone> = { pendiente: 'info', parcial: 'warn', discrepancias: 'bad', completa: 'ok', no_requiere: 'mute' }
export const PAY_LABEL: Record<PaymentStatus, string> = { pendiente: 'Pendiente', parcial: 'Parcialmente pagada', pagada: 'Pagada' }
export const PAY_TONE: Record<PaymentStatus, Tone> = { pendiente: 'mute', parcial: 'warn', pagada: 'ok' }
export const AUTH_LABEL: Record<AuthStatus, string> = { autorizado: 'Autorizado', pendiente_cotizacion: 'Pendiente de cotización', rechazado: 'Rechazado' }
export const AUTH_TONE: Record<AuthStatus, Tone> = { autorizado: 'ok', pendiente_cotizacion: 'warn', rechazado: 'mute' }
export const LINE_LABEL: Record<LineStatus, string> = {
  pendiente: 'Pendiente',
  verificado: 'Verificado',
  discrepancia: 'Discrepancia',
  pendiente_cotizacion: 'En cotización',
  rechazado: 'Rechazado',
  no_requiere: 'No requiere fresado',
}
export const LINE_TONE: Record<LineStatus, Tone> = {
  pendiente: 'info',
  verificado: 'ok',
  discrepancia: 'bad',
  pendiente_cotizacion: 'warn',
  rechazado: 'mute',
  no_requiere: 'mute',
}
export const ORIGIN_LABEL: Record<OrderOrigin, string> = { sheets: 'Google Sheets', pdf: 'PDF / fotografía', manual: 'Formulario manual' }
export const DISC_TYPE_LABEL: Record<DiscrepancyType, string> = {
  faltante: 'Cantidad inferior a la autorizada',
  excedente: 'Cantidad superior a la autorizada',
  informacion: 'Diferencia en la información',
  manual: 'Otra inconsistencia',
}
export const ISSUE_LABEL: Record<ReviewIssue, string> = {
  ilegible: 'PDF ilegible',
  baja_calidad: 'Fotografía de baja calidad',
  sin_numero: 'Número de orden no identificado',
  incompleta: 'Información incompleta',
  duplicada: 'Posible orden duplicada',
  proc_desconocido: 'Procedimiento desconocido',
  diferencia_sheets: 'Diferencia Sheets vs PDF',
  autorizacion_ambigua: 'Autorización ambigua',
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
let DATE_FMT: 'dd/mm/aaaa' | 'aaaa-mm-dd' | 'dd mmm aaaa' = 'dd/mm/aaaa'
export const setDateFormat = (f: typeof DATE_FMT) => {
  DATE_FMT = f
}
export function fdate(iso?: string) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  if (DATE_FMT === 'aaaa-mm-dd') return `${y}-${m}-${d}`
  if (DATE_FMT === 'dd mmm aaaa') return `${+d} ${MONTHS[+m - 1]} ${y}`
  return `${d}/${m}/${y}`
}
export function fdatetime(iso?: string) {
  if (!iso) return '—'
  return `${fdate(iso)} · ${iso.slice(11, 16)}`
}
export function relTime(iso: string, now = nowIso()) {
  const diff = (new Date(now).getTime() - new Date(iso).getTime()) / 60000
  if (diff < 1) return 'hace un momento'
  if (diff < 60) return `hace ${Math.round(diff)} min`
  if (diff < 1440) return `hace ${Math.round(diff / 60)} h`
  return `hace ${Math.round(diff / 1440)} d`
}
/** Fecha local en ISO sin zona (la demo usa hora local). */
export function nowIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
export const today = () => nowIso().slice(0, 10)
export const uid = (p: string) => p + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase()
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Nombre de cada tipo de evento del historial. */
export const EV_LABEL: Record<AuditType, string> = {
  orden_creada: 'Creación de orden',
  sincronizacion: 'Sincronización',
  pago: 'Actualización de pago',
  autorizacion: 'Autorización',
  verificacion: 'Verificación de fresado',
  discrepancia: 'Discrepancia',
  reproceso: 'Reproceso',
  correccion: 'Corrección',
  eliminacion: 'Eliminación lógica',
  disco: 'Disco',
  importacion: 'Importación',
  documento: 'Documento',
  catalogo: 'Catálogo',
  conflicto: 'Conflicto',
  inventario: 'Inventario',
}
