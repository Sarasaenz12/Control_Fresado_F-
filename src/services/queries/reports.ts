// ===== Reportes: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `Consolidated` del backend.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { reportRequest, type DayRange, type ReportApiId, type ReportParams } from '../../domain/reportsApi'

export interface CountApi {
  key: string
  pieces: number
}

/** Piezas fresadas válidas entre dos días del laboratorio, con sus agrupaciones (un solo conteo). */
export interface ConsolidatedApi {
  from: string
  to: string
  total: number
  /** Cada día del rango, con ceros. */
  byDay: CountApi[]
  byMonth: CountApi[]
  byArea: CountApi[]
  byMaterial: CountApi[]
  byProcedure: CountApi[]
}

export type { DayRange }

export const reportKeys = {
  all: ['reports'] as const,
  consolidated: (range: DayRange) => [...reportKeys.all, 'consolidated', range] as const,
  report: (id: ReportApiId, params: ReportParams) => [...reportKeys.all, id, params] as const,
}

export const fetchConsolidated = (range: DayRange): Promise<ConsolidatedApi> =>
  api.unwrap<ConsolidatedApi>(api.client.GET('/api/reports/consolidated', { params: { query: range } } as never) as never)

/** Al cambiar el periodo se conserva el gráfico anterior mientras llega el nuevo. */
export const useConsolidatedQuery = (range: DayRange) =>
  useQuery({ queryKey: reportKeys.consolidated(range), queryFn: () => fetchConsolidated(range), placeholderData: keepPreviousData })

// --- Reportes de inventario (`InventoryReportsService` del backend) ---

export interface StockReportApi {
  totals: { available: number; inUse: number; retired: number }
  items: {
    referenceId: string
    name: string
    material: string
    brand: string
    discType: string
    available: number
    inUse: number
    retired: number
    minStock: number | null
    lowStock: boolean
  }[]
}

export interface InUseReportApi {
  total: number
  items: { discNumber: string | null; reference: string; material: string; recipient: string; since: string; days: number }[]
}

export interface MovementsReportApi {
  total: number
  byType: Record<'INTAKE' | 'DELIVERY' | 'RETURN', number>
  items: {
    date: string
    type: 'INTAKE' | 'DELIVERY' | 'RETURN'
    discNumber: string | null
    reference: string
    material: string
    quantity: number
    detail: string
  }[]
}

export interface UsageTimesReportApi {
  uses: number
  averageDays: number
  byMaterial: { material: string; uses: number; averageDays: number }[]
  items: {
    discNumber: string | null
    reference: string
    material: string
    recipient: string
    startedOn: string
    endedOn: string
    days: number
    outcome: 'EXHAUSTED' | 'REUSABLE'
  }[]
}

export interface PurchasesReportApi {
  invoices: number
  discs: number
  suppliers: { supplier: string; invoices: number; discs: number; lines: { reference: string; material: string; quantity: number }[] }[]
}

/** Lo que devuelve cada reporte. */
export interface ReportDataApi {
  produccion: ConsolidatedApi
  area: ConsolidatedApi
  material: ConsolidatedApi
  procedimiento: ConsolidatedApi
  existencias: StockReportApi
  'en-uso': InUseReportApi
  movimientos: MovementsReportApi
  tiempos: UsageTimesReportApi
  compras: PurchasesReportApi
}

export function fetchReport<K extends ReportApiId>(id: K, params: ReportParams): Promise<ReportDataApi[K]> {
  const { path, query } = reportRequest(id, params)
  return api.unwrap<ReportDataApi[K]>(api.client.GET(path as never, { params: { query } } as never) as never)
}

/** El mismo reporte en .xlsx, generado por el servidor. */
export function downloadReport(id: ReportApiId, params: ReportParams): Promise<Blob> {
  const { path, query } = reportRequest(id, params)
  return api.unwrap<Blob>(api.client.GET(`${path}/export` as never, { params: { query }, parseAs: 'blob' } as never) as never)
}

/** Sin conservar datos previos: cada reporte tiene su propia forma y no debe dibujarse con los de otro. */
export const useReportQuery = <K extends ReportApiId>(id: K, params: ReportParams) =>
  useQuery({ queryKey: reportKeys.report(id, params), queryFn: () => fetchReport(id, params) })
