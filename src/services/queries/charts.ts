// ===== «Mis gráficas»: consultas al servidor (`ChartsController` del backend) =====
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { ChartDimensionApi, ChartMetricApi, ChartTypeApi } from '../../domain/chartsApi'

export interface ChartDraftApi {
  name: string
  metric: ChartMetricApi
  dimension: ChartDimensionApi
  chartType: ChartTypeApi
}

export interface ChartApi extends ChartDraftApi {
  id: string
  createdAt: string
  updatedAt: string
}

export const chartKeys = { all: ['charts'] as const }

export const fetchCharts = () => api.unwrap<ChartApi[]>(api.client.GET('/api/charts' as never) as never)

/** Con `id` edita; sin él, crea. */
export function saveChart({ id, ...draft }: ChartDraftApi & { id?: string }) {
  const request = id
    ? api.client.PATCH('/api/charts/{id}' as never, { params: { path: { id } }, body: draft } as never)
    : api.client.POST('/api/charts' as never, { body: draft } as never)
  return api.unwrap<ChartApi>(request as never)
}

export const deleteChart = (id: string) => api.unwrap<void>(api.client.DELETE('/api/charts/{id}' as never, { params: { path: { id } } } as never) as never)

export const useChartsQuery = () => useQuery({ queryKey: chartKeys.all, queryFn: fetchCharts })

function useChartMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: chartKeys.all }) })
}

export const useSaveChart = () => useChartMutation(saveChart)
export const useDeleteChart = () => useChartMutation(deleteChart)
