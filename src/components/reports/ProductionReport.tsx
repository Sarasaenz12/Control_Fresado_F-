import { TrendingUp, Layers, Disc3, ClipboardCheck, RotateCcw } from 'lucide-react'
import type { Filters, Granularity } from '../../models/types'
import { useApp } from '../../store/store'
import { Kpi, Segmented } from '../ui'
import { ChartCard, MultiBar } from '../charts'
import { total } from '../../domain/analytics'
import { ReportStats } from '../ReportStats'
import { productionRows } from '../../domain/reportsView'
import { DataCard } from './DataCard'

/** Producción: KPIs y unidades físicas y válidas por periodo. */
export function ProductionReport({ f, g, setG }: { f: Filters; g: Granularity; setG: (g: Granularity) => void }) {
  const { s } = useApp()
  const rows = productionRows(s, f, g)
  return (
    <>
      <ReportStats cols={4}>
        <Kpi label="Unidades físicas" value={total(s, 'physical', f)} icon={Layers} />
        <Kpi label="Unidades válidas" value={total(s, 'valid', f)} icon={ClipboardCheck} tone="ok" />
        <Kpi label="Discos distintos" value={total(s, 'discs', f)} icon={Disc3} />
        <Kpi label="Reprocesos" value={total(s, 'reprocesses', f)} icon={RotateCcw} tone="warn" />
      </ReportStats>
      <ChartCard
        title="Producción por periodo"
        icon={TrendingUp}
        action={
          <Segmented
            size="sm"
            value={g}
            onChange={setG}
            options={[
              { value: 'dia', label: 'Diaria' },
              { value: 'semana', label: 'Semanal' },
              { value: 'mes', label: 'Mensual' },
              { value: 'anio', label: 'Anual' },
            ]}
          />
        }
      >
        <MultiBar data={rows} keys={['Unidades físicas', 'Unidades válidas']} height={300} />
      </ChartCard>
      <DataCard rows={rows.map((r) => [r.label, r['Unidades físicas'], r['Unidades válidas']])} headers={['Periodo', 'Físicas', 'Válidas']} />
    </>
  )
}
