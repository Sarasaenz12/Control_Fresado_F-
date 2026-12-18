// Iconos de cada tipo de gráfica y filtros que aplican según la métrica.
import type React from 'react'
import { AreaChart, BarChart3, BarChartHorizontal, Donut, LineChart, PieChart, Table2 } from 'lucide-react'
import type { ChartType, Metric } from '../../models/types'
import { isInventoryMetric } from '../../domain/analytics'
import type { FilterKey } from '../FilterBar'

export const TYPE_ICON: Record<ChartType, React.ElementType> = {
  bar: BarChart3,
  hbar: BarChartHorizontal,
  line: LineChart,
  pie: PieChart,
  donut: Donut,
  area: AreaChart,
  table: Table2,
}

const INVENTORY_KEYS: FilterKey[] = ['fecha', 'area', 'material', 'dtype', 'brand', 'color', 'thickness', 'reference']
const MILLING_KEYS: FilterKey[] = ['fecha', 'area', 'material', 'procedure', 'brand', 'dtype', 'color', 'thickness', 'reference', 'client', 'disc', 'status']

/** Filtros que tienen sentido para la métrica de la gráfica. */
export const chartFilterKeys = (m: Metric) => (isInventoryMetric(m) ? INVENTORY_KEYS : MILLING_KEYS)
