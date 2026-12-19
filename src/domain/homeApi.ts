// ===== Inicio contra el servidor (puro): periodo, serie del gráfico, discrepancias por orden y resumen de la hoja =====
import { differenceText } from './verificationApi'

export const HOME_PERIODS = [
  { id: '30', label: 'Últimos 30 días' },
  { id: '90', label: 'Últimos 90 días' },
  { id: 'anio', label: 'Este año' },
] as const

export type HomePeriodId = (typeof HOME_PERIODS)[number]['id']

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Días del laboratorio, ambos incluidos: «30 días» son hoy y los 29 anteriores. */
export function homePeriod(id: HomePeriodId, today: string) {
  const from = id === 'anio' ? `${today.slice(0, 4)}-01-01` : addDays(today, 1 - Number(id))
  return { from, to: today }
}

export type Granularity = 'dia' | 'semana' | 'mes'

interface Count {
  key: string
  pieces: number
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const ddmm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`
/** El lunes de la semana del día. */
const monday = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))

/** Las piezas válidas del consolidado, por día, semana (de lunes a domingo) o mes. */
export function piecesSeries(c: { byDay: Count[]; byMonth: Count[] }, g: Granularity) {
  if (g === 'mes') return c.byMonth.map((m) => ({ key: m.key, label: `${MONTHS[Number(m.key.slice(5, 7)) - 1]} ${m.key.slice(0, 4)}`, value: m.pieces }))
  if (g === 'dia') return c.byDay.map((d) => ({ key: d.key, label: ddmm(d.key), value: d.pieces }))
  const weeks = new Map<string, number>()
  for (const d of c.byDay) weeks.set(monday(d.key), (weeks.get(monday(d.key)) ?? 0) + d.pieces)
  return [...weeks].map(([key, value]) => ({ key, label: `Sem. ${ddmm(key)}`, value }))
}

interface DiscrepancyLike {
  orderId: string
  orderNumber: string
  client: string
  workType: string
  difference: number
}

/** Una fila por orden con sus procedimientos descuadrados: «Corona: falta 1 · Puente: sobran 2». */
export function discrepancyOrders(items: DiscrepancyLike[]) {
  const byOrder = new Map<string, { orderId: string; orderNumber: string; client: string; parts: string[] }>()
  for (const d of items) {
    const row = byOrder.get(d.orderId) ?? { orderId: d.orderId, orderNumber: d.orderNumber, client: d.client, parts: [] }
    row.parts.push(`${d.workType}: ${differenceText(d.difference).toLowerCase()}`)
    byOrder.set(d.orderId, row)
  }
  return [...byOrder.values()].map(({ parts, ...o }) => ({ ...o, detail: parts.join(' · ') }))
}

export interface SyncSummaryLike {
  created: number
  updated: number
  unchanged: number
  beforeCutoff: number
  skipped: unknown[]
}

/** Qué trajo la sincronización con la hoja de órdenes, en una línea. */
export function syncSummaryText(r: SyncSummaryLike) {
  const parts = [
    r.created ? `${r.created} nueva(s)` : 'Sin órdenes nuevas',
    r.updated && `${r.updated} actualizada(s)`,
    r.skipped.length && `${r.skipped.length} fila(s) para revisión`,
  ]
  return parts.filter(Boolean).join(' · ')
}
