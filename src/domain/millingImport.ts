// ===== Importación del historial de fresados (Google Forms / Sheets, Excel o CSV): validación y plan de carga (puros) =====
// Nunca se inventan órdenes: un fresado sin orden digital se guarda como registro histórico.
import type { AppState, ImportBatch, MillingRecord } from '../models/types'
import { normalizeNumber } from './inventory'
import { parseDate, suggestColumns } from './inventoryImport'

export type ImportSource = 'sheets' | 'excel' | 'csv'
export const SOURCE_LABEL: Record<ImportSource, string> = { sheets: 'Google Sheets', excel: 'Excel', csv: 'CSV' }

export const MILLING_FIELDS = [
  { id: 'fecha', label: 'Fecha de fresado', required: true, re: /fecha.*fres|^fecha$/i },
  { id: 'registro', label: 'Marca temporal (registro)', required: false, re: /marca|temporal|timestamp/i },
  { id: 'orden', label: 'Número de orden', required: false, re: /orden/i },
  { id: 'paciente', label: 'Paciente', required: false, re: /paciente/i },
  { id: 'doctor', label: 'Cliente / doctor', required: false, re: /doctor|cliente/i },
  { id: 'procedimiento', label: 'Procedimiento', required: true, re: /proced/i },
  { id: 'cantidad', label: 'Cantidad', required: true, re: /cant/i },
  { id: 'disco', label: 'Número de disco', required: true, re: /disco/i },
  { id: 'material', label: 'Material', required: false, re: /material/i },
] as const
export type MillingFieldId = (typeof MILLING_FIELDS)[number]['id']
export type MillingMapping = Partial<Record<MillingFieldId, string>>

export type MillingRowStatus = 'valido' | 'duplicado' | 'incompleto' | 'revision'
export interface MillingRow {
  i: number
  raw: Record<string, string>
  status: MillingRowStatus
  issues: string[]
  data?: { date: string; reg?: string; proc: string; qty: number; disc: string; ref?: string; patient?: string; doctor?: string }
}

/** Columna sugerida para cada campo del historial. */
export const suggestMillingMapping = (headers: string[]): MillingMapping => suggestColumns(MILLING_FIELDS, headers)

/** Campos obligatorios que aún no tienen columna. */
export const missingMillingFields = (map: MillingMapping) => MILLING_FIELDS.filter((f) => f.required && !map[f.id])

/** Clasifica cada fila: válida, duplicada (en el archivo o ya registrada), incompleta o pendiente de revisión. */
export function classifyMillingRows(s: AppState, raw: Record<string, string>[], map: MillingMapping): MillingRow[] {
  const seen = new Set<string>()
  return raw.map((r, i) => {
    const g = (k: MillingFieldId) => (map[k] ? String(r[map[k]!] ?? '').trim() : '')
    const issues: string[] = []
    const date = parseDate(g('fecha'))
    const procRaw = g('procedimiento')
    const qty = +g('cantidad')
    const disc = normalizeNumber(g('disco'))
    if (!date) issues.push('Sin fecha de fresado')
    if (!procRaw) issues.push('Sin procedimiento')
    if (!(qty > 0)) issues.push('Sin cantidad válida')
    if (!disc) issues.push('Sin número de disco')
    if (issues.length) return { i, raw: r, status: 'incompleto', issues }
    const proc = s.catalogs.procedures.find(
      (p) => p.name.toLowerCase().startsWith(procRaw.toLowerCase()) || procRaw.toLowerCase().startsWith(p.name.toLowerCase().split(' ')[0]),
    )
    const ref = g('orden')
    const key = [date, proc?.id ?? procRaw, qty, disc, ref].join('|')
    const data = {
      date,
      reg: parseDate(g('registro')) || undefined,
      proc: proc?.id ?? '',
      qty,
      disc,
      ref: ref || undefined,
      patient: g('paciente') || undefined,
      doctor: g('doctor') || undefined,
    }
    if (seen.has(key)) return { i, raw: r, status: 'duplicado', issues: ['Fila repetida en el archivo'], data }
    seen.add(key)
    const existsHist = s.records.some(
      (x) => x.discId === disc && x.procedure === proc?.id && x.qty === qty && (x.milledAt ?? x.registeredAt).slice(0, 10) === date,
    )
    const order = /^\d{5}$/.test(ref) ? s.orders.find((o) => o.id === ref) : undefined
    const inApp = order && s.records.some((x) => x.orderId === order.id && x.procedure === proc?.id && x.qty === qty && !x.voided)
    if (existsHist || inApp)
      return { i, raw: r, status: 'duplicado', issues: [inApp ? `Ya registrado en la orden ${ref}` : 'Ya existe en el aplicativo'], data }
    if (!proc) issues.push(`Procedimiento desconocido: «${procRaw}»`)
    if (!s.discs.some((d) => d.id === disc)) issues.push(`Disco ${disc} no registrado (sus características se desconocen)`)
    if (issues.length) return { i, raw: r, status: 'revision', issues, data }
    const note = ref && !order ? [`Orden física ${ref}: se conserva como referencia, sin crear orden`] : !ref ? ['Sin orden digital: registro histórico'] : []
    return { i, raw: r, status: 'valido', issues: note, data }
  })
}

/** Registros históricos de las filas válidas (con su procedencia) y el resumen del lote importado. */
export function millingImportPlan(
  rows: MillingRow[],
  { source, fileName, now, newId }: { source: ImportSource; fileName: string; now: string; newId: (prefix: string) => string },
): { records: MillingRecord[]; batch: ImportBatch } {
  const src = `${SOURCE_LABEL[source]} · ${fileName}`
  const count = (st: MillingRowStatus) => rows.filter((r) => r.status === st).length
  const valid = rows.filter((r) => r.status === 'valido')
  const records: MillingRecord[] = valid.map(({ i, data }) => ({
    id: newId('R'),
    orderId: null,
    lineId: null,
    procedure: data!.proc,
    discId: data!.disc,
    qty: data!.qty,
    registeredAt: (data!.reg ?? data!.date) + 'T12:00:00',
    milledAt: data!.date,
    source: 'historico',
    historicSource: `${src} · fila ${i + 2}`,
    notes:
      [data!.ref && `Orden de referencia: ${data!.ref}`, data!.patient && `Paciente: ${data!.patient}`, data!.doctor && `Doctor: ${data!.doctor}`]
        .filter(Boolean)
        .join(' · ') || undefined,
  }))
  const batch: ImportBatch = {
    id: newId('IM'),
    at: now,
    source: SOURCE_LABEL[source],
    fileName,
    found: rows.length,
    valid: valid.length,
    duplicates: count('duplicado'),
    incomplete: count('incompleto'),
    imported: records.length,
    review: count('revision') + count('incompleto'),
  }
  return { records, batch }
}
