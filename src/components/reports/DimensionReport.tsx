import { BarChart3, TrendingUp } from 'lucide-react'
import type { Dimension, Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Segmented } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { aggregate } from '../../domain/analytics'
import { dimensionRows } from '../../domain/reportsView'
import { DataCard } from './DataCard'

/** Fresados agrupados por una dimensión: gráfica, participación, tabla y evolución mensual. */
export function DimensionReport({
  f,
  dim,
  metric,
  setMetric,
  title,
}: {
  f: Filters
  dim: Dimension
  metric: 'physical' | 'valid'
  setMetric: (m: 'physical' | 'valid') => void
  title: string
}) {
  const { s } = useApp()
  const data = aggregate(s, metric, dim, f)
  const discs = aggregate(s, 'discs', dim === 'disco' ? 'procedimiento' : dim, f)
  const totalU = data.reduce((a, d) => a + d.value, 0)
  const evo = aggregate(s, metric, 'fecha', f, 'mes')
  return (
    <>
      <div className="flex justify-end">
        <Segmented
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'physical', label: 'Unidades físicas' },
            { value: 'valid', label: 'Unidades válidas' },
          ]}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title={title} subtitle={`${totalU} unidades`} icon={BarChart3}>
          <SimpleChart
            data={dim === 'disco' ? data.slice(0, 12) : data}
            type={dim === 'disco' || dim === 'cliente' ? 'hbar' : 'bar'}
            unit="u."
            valueName="Unidades"
            height={300}
          />
        </ChartCard>
        <ChartCard title="Participación" icon={BarChart3}>
          <SimpleChart data={data} type="donut" unit="u." height={300} />
        </ChartCard>
      </div>
      <DataCard headers={['Grupo', 'Unidades', '%', dim === 'disco' ? '' : 'Discos distintos']} rows={dimensionRows(data, discs, dim)} />
      <ChartCard title="Evolución mensual con estos filtros" icon={TrendingUp}>
        <SimpleChart data={evo} type="line" unit="u." valueName="Unidades" height={220} />
      </ChartCard>
    </>
  )
}
