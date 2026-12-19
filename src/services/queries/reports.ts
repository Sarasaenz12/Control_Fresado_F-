// ===== Reportes: consultas al servidor =====
// Los cuerpos de respuesta aún no están en el OpenAPI: los tipos reflejan `Consolidated` del backend.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'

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

export interface DayRange {
  from: string
  to: string
}

export const reportKeys = {
  all: ['reports'] as const,
  consolidated: (range: DayRange) => [...reportKeys.all, 'consolidated', range] as const,
}

export const fetchConsolidated = (range: DayRange): Promise<ConsolidatedApi> =>
  api.unwrap<ConsolidatedApi>(api.client.GET('/api/reports/consolidated', { params: { query: range } } as never) as never)

/** Al cambiar el periodo se conserva el gráfico anterior mientras llega el nuevo. */
export const useConsolidatedQuery = (range: DayRange) =>
  useQuery({ queryKey: reportKeys.consolidated(range), queryFn: () => fetchConsolidated(range), placeholderData: keepPreviousData })
