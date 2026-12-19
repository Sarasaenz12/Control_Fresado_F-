// ===== Las cifras de una gráfica guardada, desde los reportes del servidor =====
import { Select } from '../ui'
import { SimpleChart } from '../charts'
import { QueryState } from '../QueryState'
import type { ChartType } from '../../models/types'
import { HOME_PERIODS, type HomePeriodId } from '../../domain/homeApi'
import { metricOf, piecesPoints, stockPoints, type ChartDimensionApi, type ChartMetricApi, type ChartTypeApi } from '../../domain/chartsApi'
import type { DayRange } from '../../domain/reportsApi'
import { useConsolidatedQuery, useReportQuery } from '../../services/queries/reports'

interface Props {
  chart: { metric: ChartMetricApi; dimension: ChartDimensionApi; chartType: ChartTypeApi }
  range: DayRange
  height?: number
}

/** Piezas válidas del consolidado en el periodo, o discos disponibles de ahora. */
export function ChartData(props: Props) {
  return props.chart.metric === 'VALID_PIECES' ? <PiecesChart {...props} /> : <StockChart {...props} />
}

function PiecesChart({ chart, range, height }: Props) {
  const q = useConsolidatedQuery(range)
  return (
    <QueryState query={q} loadingLabel="Cargando gráfica…">
      {(c) => <Plot chart={chart} data={piecesPoints(c, chart.dimension)} height={height} />}
    </QueryState>
  )
}

function StockChart({ chart, height }: Props) {
  const q = useReportQuery('existencias', { from: '', to: '' })
  return (
    <QueryState query={q} loadingLabel="Cargando gráfica…">
      {(s) => <Plot chart={chart} data={stockPoints(s, chart.dimension)} height={height} />}
    </QueryState>
  )
}

function Plot({ chart, data, height }: { chart: Props['chart']; data: { key: string; label: string; value: number }[]; height?: number }) {
  const m = metricOf(chart.metric)
  return <SimpleChart data={data} type={chart.chartType.toLowerCase() as ChartType} unit={m.unit} valueName={m.short} height={height} />
}

/** Periodo de las piezas válidas (los discos disponibles son de ahora y no lo usan). */
export function PeriodSelect({ value, onChange }: { value: HomePeriodId; onChange: (v: HomePeriodId) => void }) {
  return (
    <Select
      aria-label="Periodo"
      value={value}
      onChange={(v) => onChange(v as HomePeriodId)}
      options={HOME_PERIODS.map((p) => ({ value: p.id, label: p.label }))}
      className="w-44"
    />
  )
}
