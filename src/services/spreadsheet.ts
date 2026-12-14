// ===== Lectura y escritura de hojas de cálculo (Excel y CSV) =====
// Reemplaza a `xlsx` (SheetJS), que tiene vulnerabilidades altas sin parche. Lee con `read-excel-file`
// y escribe con `write-excel-file`; el CSV se interpreta aquí. Solo se admite .xlsx (no el .xls antiguo).
import readXlsxFile from 'read-excel-file/browser'
import writeXlsxFile from 'write-excel-file/browser'

/** Una fila leída: encabezado → texto de la celda (vacío si no hay nada). */
export type SheetRow = Record<string, string>
export interface ReadSheet {
  name: string
  rows: SheetRow[]
}
type Cell = string | number | boolean | null | undefined
/** Fila a escribir: encabezado → valor. */
export type OutRow = Record<string, Cell>

const pad = (n: number) => String(n).padStart(2, '0')

/** Texto de una celda leída. Las fechas salen como AAAA-MM-DD (nunca se inventan ni se reinterpretan). */
function cellText(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`
  return String(v).trim()
}

/** Primera fila = encabezados; las filas totalmente vacías se descartan. Encabezados repetidos o vacíos se numeran. */
export function rowsFromMatrix(matrix: unknown[][]): SheetRow[] {
  const [head = [], ...body] = matrix
  const seen = new Map<string, number>()
  const keys = head.map((h, i) => {
    const base = cellText(h) || `Columna ${i + 1}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}_${n}`
  })
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, cellText(r[i])]))).filter((row) => Object.values(row).some((v) => v !== ''))
}

/** CSV según RFC 4180 (comillas, comas y saltos dentro de comillas). El separador (, ; o tabulador) se detecta en la primera línea. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => firstLine.split(c).length - 1
  const sep = [';', '\t'].reduce((best, c) => (count(c) > count(best) ? c : best), ',')
  const out: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      out.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length) {
    row.push(field)
    out.push(row)
  }
  return out
}

/** Filas de un texto CSV. */
export const readCsvText = (text: string): SheetRow[] => rowsFromMatrix(parseCsv(text))

/** Lee un archivo .xlsx (todas las hojas) o .csv (una hoja con el nombre del archivo). */
export async function readSpreadsheetFile(file: File): Promise<ReadSheet[]> {
  if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
    return [{ name: file.name, rows: readCsvText(await file.text()) }]
  }
  const sheets = await readXlsxFile(file)
  return sheets.map((s) => ({ name: s.sheet, rows: rowsFromMatrix(s.data as unknown[][]) }))
}

/** Columnas de una hoja de objetos: las claves en orden de aparición (como hacía `json_to_sheet`). */
export function headersOf(rows: OutRow[]): string[] {
  const keys = new Set<string>()
  for (const r of rows) for (const k of Object.keys(r)) keys.add(k)
  return [...keys]
}

export interface Workbook {
  sheets: { name: string; rows: OutRow[] }[]
}
export const newWorkbook = (): Workbook => ({ sheets: [] })
export function addSheet(wb: Workbook, name: string, rows: OutRow[]) {
  wb.sheets.push({ name, rows })
}

/** Hojas en el formato de `write-excel-file`: encabezado en negrita, números como números, celdas vacías sin valor. */
export function buildSheets(wb: Workbook) {
  return wb.sheets.map(({ name, rows }) => {
    const headers = headersOf(rows)
    return {
      sheet: name,
      columns: headers.map((h) => ({
        width: Math.min(50, Math.max(10, Math.max(h.length, ...rows.map((r) => String(r[h] ?? '').length)) + 2)),
      })),
      data: [
        headers.map((value) => ({ value, fontWeight: 'bold' as const })),
        ...rows.map((r) => headers.map((h) => (r[h] === undefined || r[h] === null || r[h] === '' ? null : { value: r[h] as string | number | boolean }))),
      ],
    }
  })
}

/** Descarga el libro como .xlsx. */
export async function saveWorkbook(wb: Workbook, filename: string): Promise<void> {
  await writeXlsxFile(buildSheets(wb) as never).toFile(filename)
}
