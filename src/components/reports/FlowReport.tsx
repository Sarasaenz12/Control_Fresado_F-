import { ReportStats } from '../ReportStats'
import { ArrowDownUp, FileSpreadsheet, Disc3, Trophy } from 'lucide-react'
import type { Filters, Granularity } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Kpi, Segmented } from '../ui'
import { ChartCard, MultiBar, SimpleChart } from '../charts'
import { aggregate, aggregateSeries, total } from '../../domain/analytics'
import { exportFilteredXlsx } from '../../services/exporter'
import { xlsDone } from './shared'
import { mergeFlow } from '../../domain/inventoryReports'

// ---------- Ingresos y salidas ----------
export function FlowReport({ f, g, setG }: { f: Filters; g: Granularity; setG: (g: Granularity) => void }) {
  const { s, toast } = useApp()
  const ins = aggregate(s, 'intakes', 'fecha', f, g),
    outs = aggregate(s, 'outputs', 'fecha', f, g)
  const rows = mergeFlow(ins, outs)
  const top = aggregate(s, 'outputs', 'referencia', f).slice(0, 8)
  const byMat = aggregateSeries(s, 'outputs', 'fecha', 'material', f, g)
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Ingresos en el periodo" value={total(s, 'intakes', f)} icon={ArrowDownUp} tone="ok" />
        <Kpi label="Salidas en el periodo" value={total(s, 'outputs', f)} icon={ArrowDownUp} tone="brand" />
        <Kpi label="Referencia más entregada" value={<span className="text-base">{top[0]?.label ?? '—'}</span>} icon={Trophy} />
      </ReportStats>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          value={g}
          onChange={setG}
          size="sm"
          options={[
            { value: 'dia', label: 'Día' },
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mes' },
            { value: 'anio', label: 'Año' },
          ]}
        />
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'ingresos_salidas',
                [{ title: 'Top referencias', data: top, valueName: 'Salidas' }],
                [
                  { title: 'Ingresos y salidas', rows },
                  { title: 'Salidas por material', rows: byMat.data },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <ChartCard title="Ingresos y salidas por periodo" icon={ArrowDownUp} exportName="ingresos_salidas">
        <MultiBar data={rows} keys={['Ingresos', 'Salidas']} unit="discos" />
      </ChartCard>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Salidas por material" icon={Disc3} exportName="salidas_material">
          <MultiBar data={byMat.data} keys={byMat.keys} stacked unit="discos" />
        </ChartCard>
        <ChartCard title="Referencias con mayor número de salidas" icon={Trophy} exportName="top_referencias">
          <SimpleChart data={top} type="hbar" unit="discos" valueName="Salidas" />
        </ChartCard>
      </div>
    </>
  )
}
