// Catálogo de reportes prediseñados: nombre, icono, grupo, dimensión y filtros que aplican.
import type React from 'react'
import {
  AlertTriangle,
  ArrowDownUp,
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Disc3,
  GitCompare,
  Layers,
  Palette,
  RotateCcw,
  Ruler,
  Stethoscope,
  Tag,
  Timer,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react'
import type { Dimension, Metric } from '../../models/types'
import { isInventoryMetric } from '../../domain/analytics'
import type { FilterKey } from '../FilterBar'

export type ReportId =
  | 'produccion'
  | 'procedimiento'
  | 'material'
  | 'color'
  | 'espesor'
  | 'marca'
  | 'area'
  | 'disco'
  | 'cliente'
  | 'ordenes'
  | 'discrepancias'
  | 'reprocesos'
  | 'comparacion'
  | 'existencias'
  | 'reposicion'
  | 'flujo'
  | 'consumo'
  | 'ciclo'
  | 'mensual'
export const REPORTS: { id: ReportId; label: string; icon: React.ElementType; group: string }[] = [
  { id: 'produccion', label: 'Producción', icon: TrendingUp, group: 'Producción' },
  { id: 'procedimiento', label: 'Por procedimiento', icon: BarChart3, group: 'Fresados' },
  { id: 'material', label: 'Por material', icon: Layers, group: 'Fresados' },
  { id: 'color', label: 'Por color', icon: Palette, group: 'Fresados' },
  { id: 'espesor', label: 'Por altura', icon: Ruler, group: 'Fresados' },
  { id: 'marca', label: 'Por marca', icon: Tag, group: 'Fresados' },
  { id: 'area', label: 'Clínica y laboratorio', icon: Building2, group: 'Fresados' },
  { id: 'disco', label: 'Discos más utilizados', icon: Disc3, group: 'Fresados' },
  { id: 'cliente', label: 'Trabajos por cliente', icon: Stethoscope, group: 'Fresados' },
  { id: 'ordenes', label: 'Órdenes verificadas', icon: ClipboardCheck, group: 'Control' },
  { id: 'discrepancias', label: 'Discrepancias', icon: AlertTriangle, group: 'Control' },
  { id: 'reprocesos', label: 'Reprocesos', icon: RotateCcw, group: 'Control' },
  { id: 'comparacion', label: 'Comparación entre periodos', icon: GitCompare, group: 'Análisis' },
  { id: 'mensual', label: 'Informe mensual', icon: CalendarDays, group: 'Análisis' },
  { id: 'existencias', label: 'Existencias por referencia', icon: Boxes, group: 'Inventario' },
  { id: 'reposicion', label: 'Stock bajo y agotadas', icon: TriangleAlert, group: 'Inventario' },
  { id: 'flujo', label: 'Ingresos y salidas', icon: ArrowDownUp, group: 'Inventario' },
  { id: 'consumo', label: 'Consumo mensual por referencia', icon: CalendarRange, group: 'Inventario' },
  { id: 'ciclo', label: 'Retiros, duración y unidades por disco', icon: Timer, group: 'Inventario' },
]
export const GROUPS = [...new Set(REPORTS.map((x) => x.group))]
const INV: ReportId[] = ['existencias', 'reposicion', 'flujo', 'consumo', 'ciclo']
export const DIM: Partial<Record<string, Dimension>> = {
  procedimiento: 'procedimiento',
  material: 'material',
  color: 'color',
  espesor: 'espesor',
  marca: 'marca',
  area: 'area',
  disco: 'disco',
  cliente: 'cliente',
}

/** Reportes de inventario: usan los filtros de discos y no exportan a Excel desde el encabezado. */
export const isInventoryReport = (r: string) => INV.includes(r as ReportId)

const INVENTORY_KEYS: FilterKey[] = ['fecha', 'area', 'material', 'dtype', 'brand', 'color', 'thickness', 'reference']
const MILLING_KEYS: FilterKey[] = ['fecha', 'area', 'procedure', 'material', 'brand', 'color', 'thickness', 'client', 'disc']

/** Filtros que aplican a un reporte prediseñado o a una gráfica propia (según su métrica). */
export const reportFilterKeys = (r: string, mine?: Metric): FilterKey[] =>
  (mine ? isInventoryMetric(mine) : isInventoryReport(r)) ? INVENTORY_KEYS : MILLING_KEYS
