import type { ChartConfig, Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { MultiBar, SeriesTable, SimpleChart } from '../charts'
import { AVG_METRICS, METRICS, aggregate, aggregateSeries } from '../../domain/analytics'
import { stripEmpty } from '../../domain/chartConfig'

/** Renderiza cualquier gráfica guardada (con o sin series) — compartido por dashboard, Mis gráficas y el constructor. */
export function ConfiguredChart({ c, filters, height }: { c: ChartConfig; filters?: Filters; height?: number }) {
  const { s } = useApp()
  const f = filters ?? stripEmpty(c.filters)
  const m = METRICS.find((x) => x.id === c.metric)!
  if (c.series) {
    const { data, keys } = aggregateSeries(s, c.metric, c.dimension, c.series, f, c.granularity)
    if (c.type === 'table') return <SeriesTable data={data} keys={keys} />
    return (
      <MultiBar data={data} keys={keys} height={height} stacked={!AVG_METRICS.includes(c.metric)} line={c.type === 'line' || c.type === 'area'} unit={m.unit} />
    )
  }
  return <SimpleChart data={aggregate(s, c.metric, c.dimension, f, c.granularity)} type={c.type} unit={m.unit} valueName={m.short} height={height} />
}
