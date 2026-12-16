import { useState } from 'react'
import { TrendingUp, GitCompare } from 'lucide-react'
import type { Dimension, Filters, Metric } from '../../models/types'
import { useApp } from '../../store/store'
import { Kpi, Select } from '../ui'
import { ChartCard, MultiBar } from '../charts'
import { compareRows, defaultComparePeriods, variation } from '../../domain/reportsView'
import { DataCard } from './DataCard'

/** Comparación de una métrica entre dos periodos, agrupada por una dimensión. */
export function CompareReport({ f }: { f: Filters }) {
  const { s } = useApp()
  const [initial] = useState(() => defaultComparePeriods(new Date()))
  const [a, setA] = useState(initial.a)
  const [b, setB] = useState(initial.b)
  const [metric, setMetric] = useState<Metric>('physical')
  const [dim, setDim] = useState<Dimension>('procedimiento')
  const { rows, totalA: ta, totalB: tb } = compareRows(s, metric, dim, f, a, b)
  return (
    <>
      <div className="card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <span className="label">Periodo A</span>
          <div className="flex gap-1.5">
            <input type="date" className="input" value={a.from} onChange={(e) => setA({ ...a, from: e.target.value })} />
            <input type="date" className="input" value={a.to} onChange={(e) => setA({ ...a, to: e.target.value })} />
          </div>
        </div>
        <div>
          <span className="label">Periodo B</span>
          <div className="flex gap-1.5">
            <input type="date" className="input" value={b.from} onChange={(e) => setB({ ...b, from: e.target.value })} />
            <input type="date" className="input" value={b.to} onChange={(e) => setB({ ...b, to: e.target.value })} />
          </div>
        </div>
        <div>
          <span className="label">Métrica</span>
          <Select
            value={metric}
            onChange={(v) => setMetric(v as Metric)}
            options={[
              { value: 'physical', label: 'Unidades físicas' },
              { value: 'valid', label: 'Unidades válidas' },
              { value: 'reprocesses', label: 'Reprocesos' },
              { value: 'discrepancies', label: 'Discrepancias' },
            ]}
          />
        </div>
        <div>
          <span className="label">Agrupar por</span>
          <Select
            value={dim}
            onChange={(v) => setDim(v as Dimension)}
            options={[
              { value: 'procedimiento', label: 'Procedimiento' },
              { value: 'material', label: 'Material' },
              { value: 'area', label: 'Área' },
              { value: 'cliente', label: 'Cliente' },
            ]}
          />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Periodo A" value={ta} icon={TrendingUp} />
        <Kpi label="Periodo B" value={tb} icon={TrendingUp} />
        <Kpi label="Variación" value={variation(ta, tb)} icon={GitCompare} tone={ta >= tb ? 'ok' : 'bad'} />
      </div>
      <ChartCard title="Comparación entre periodos" icon={GitCompare}>
        <MultiBar data={rows} keys={['Periodo A', 'Periodo B']} height={300} />
      </ChartCard>
      <DataCard
        headers={['Grupo', 'Periodo A', 'Periodo B', 'Variación']}
        rows={rows.map((r) => [r.label, r['Periodo A'], r['Periodo B'], r.delta === null ? 'nuevo' : (r.delta >= 0 ? '+' : '') + r.delta + '%'])}
      />
    </>
  )
}
