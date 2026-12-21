// ===== Las cifras de una gráfica guardada, desde los reportes del servidor =====
// La imagen (PNG) la exporta la tarjeta; el Excel sale de los mismos puntos que se dibujan aquí.
import { FileSpreadsheet } from 'lucide-react'
import { Button, Select } from '../ui'
import { SimpleChart } from '../charts'
import { QueryState } from '../QueryState'
import type { ChartType } from '../../models/types'
import { HOME_PERIODS, type HomePeriodId } from '../../domain/homeApi'
import { chartExcel, metricOf, piecesPoints, stockPoints, type ChartDimensionApi, type ChartMetricApi, type ChartTypeApi } from '../../domain/chartsApi'
import { useApp } from '../../store/store'
import { addSheet, newWorkbook, saveWorkbook } from '../../services/spreadsheet'
import { errorMessage } from '../QueryState'
import type { DayRange } from '../../domain/reportsApi'
import { useConsolidatedQuery, useReportQuery } from '../../services/queries/reports'

interface Props {
  chart: { name: string; metric: ChartMetricApi; dimension: ChartDimensionApi; chartType: ChartTypeApi }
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
      {(c) => <Plot chart={chart} data={piecesPoints(c, chart.dimension)} range={range} height={height} />}
    </QueryState>
  )
}

function StockChart({ chart, range, height }: Props) {
  const q = useReportQuery('existencias', { from: '', to: '' })
  return (
    <QueryState query={q} loadingLabel="Cargando gráfica…">
      {(s) => <Plot chart={chart} data={stockPoints(s, chart.dimension)} range={range} height={height} />}
    </QueryState>
  )
}

type Points = { key: string; label: string; value: number }[]

function Plot({ chart, data, range, height }: { chart: Props['chart']; data: Points; range: DayRange; height?: number }) {
  const { toast } = useApp()
  const m = metricOf(chart.metric)
  const name = chart.name || 'Sin nombre'
  const excel = async () => {
    const x = chartExcel({ ...chart, name }, data, range)
    const wb = newWorkbook()
    addSheet(wb, x.sheet, x.rows)
    try {
      await saveWorkbook(wb, x.fileName)
      toast({ tone: 'ok', title: 'Excel generado', body: name })
    } catch (e) {
      toast({ tone: 'bad', title: 'No se pudo generar el Excel', body: errorMessage(e) })
    }
  }
  return (
    <>
      <SimpleChart data={data} type={chart.chartType.toLowerCase() as ChartType} unit={m.unit} valueName={m.short} height={height} />
      {/* `no-print`: el botón no sale en la imagen PNG de la tarjeta. */}
      <div className="no-print mt-2 flex justify-end">
        <Button size="sm" variant="ghost" icon={FileSpreadsheet} aria-label={`Exportar ${name} a Excel`} onClick={excel}>
          Excel
        </Button>
      </div>
    </>
  )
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
