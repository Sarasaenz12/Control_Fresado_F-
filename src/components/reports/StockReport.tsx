import { ReportStats } from '../ReportStats'
import { Boxes, FileSpreadsheet, Disc3, Archive, PackageX, TriangleAlert } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Card, Kpi } from '../ui'
import { ChartCard, MultiBar, SimpleChart } from '../charts'
import { aggregate, aggregateSeries, total } from '../../domain/analytics'
import { exportFilteredXlsx } from '../../services/exporter'
import { LevelsTable, xlsDone } from './shared'
import { filterStockLevels } from '../../domain/inventoryReports'

// ---------- Existencias ----------
export function StockReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const byRef = aggregate(s, 'stock', 'referencia', f)
  const byMat = aggregate(s, 'stock', 'material', f)
  const bt = aggregateSeries(s, 'stock', 'marca', 'tipo', f)
  const levels = filterStockLevels(s, f)
  const low = levels.filter((x) => x.state === 'bajo').length,
    out = levels.filter((x) => x.state === 'agotado').length
  return (
    <>
      <ReportStats cols={4}>
        <Kpi label="Discos disponibles" value={total(s, 'stock', f)} icon={Boxes} tone="ok" />
        <Kpi label="Referencias activas" value={levels.length} icon={Disc3} />
        <Kpi label="Referencias con stock bajo" value={low} icon={TriangleAlert} tone={low ? 'warn' : undefined} />
        <Kpi label="Referencias agotadas" value={out} icon={PackageX} tone={out ? 'bad' : undefined} />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'existencias',
                [
                  { title: 'Por referencia', data: byRef, valueName: 'Discos' },
                  { title: 'Por material', data: byMat, valueName: 'Discos' },
                ],
                [{ title: 'Marca y tipo', rows: bt.data }],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Existencias por referencia" icon={Boxes} exportName="existencias_referencia">
          <SimpleChart data={byRef} type="hbar" unit="discos" valueName="Disponibles" height={Math.max(220, byRef.length * 34)} />
        </ChartCard>
        <ChartCard title="Existencias por material" icon={Archive} exportName="existencias_material">
          <SimpleChart data={byMat} type="donut" unit="discos" />
        </ChartCard>
        <ChartCard title="Existencias por marca y tipo" icon={Disc3} exportName="existencias_marca_tipo" className="xl:col-span-2">
          <MultiBar data={bt.data} keys={bt.keys} stacked unit="discos" />
        </ChartCard>
      </div>
      <Card title="Existencias por referencia" icon={Boxes} pad={false} subtitle="Una fila por referencia con su stock mínimo y estado">
        <LevelsTable rows={levels} empty="Sin referencias con estos filtros." />
      </Card>
    </>
  )
}
