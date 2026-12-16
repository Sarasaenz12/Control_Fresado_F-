import { ReportStats } from '../ReportStats'
import { FileSpreadsheet, PackageX, TriangleAlert, Layers } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Kpi } from '../ui'
import { ChartCard, MultiBar } from '../charts'
import { STOCK_LABEL, referenceFull } from '../../domain/inventory'
import { exportFilteredXlsx } from '../../services/exporter'
import { nm } from '../domain'
import { LevelsTable, xlsDone } from './shared'
import { filterStockLevels } from '../../domain/inventoryReports'

// ---------- Stock bajo y agotadas ----------
export function RestockReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const levels = filterStockLevels(s, f)
  const low = levels.filter((x) => x.state === 'bajo'),
    out = levels.filter((x) => x.state === 'agotado')
  const chart = [...out, ...low].map((x) => ({ label: x.r.name + ' · ' + nm(s.catalogs.brands, x.r.brand), Disponibles: x.qty, 'Stock mínimo': x.min }))
  const rows = [...out, ...low].map((x) => ({
    label: referenceFull(s, x.r.id),
    Material: nm(s.catalogs.materials, x.r.material),
    Disponibles: x.qty,
    'Stock mínimo': x.min,
    Estado: STOCK_LABEL[x.state],
  }))
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Referencias con stock bajo" value={low.length} icon={TriangleAlert} tone={low.length ? 'warn' : undefined} />
        <Kpi label="Referencias agotadas" value={out.length} icon={PackageX} tone={out.length ? 'bad' : undefined} />
        <Kpi label="Mínimo general" value={s.settings.inventory.minStock} icon={Layers} hint="Personalizable por referencia en Configuración" />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() => xlsDone(toast, exportFilteredXlsx(s, f, 'reposicion', undefined, [{ title: 'Necesitan reposición', rows }], true))}
        >
          Excel
        </Button>
      </div>
      {!rows.length ? (
        <Alert tone="ok" title="Ninguna referencia necesita reposición">
          Todas las referencias activas superan su stock mínimo.
        </Alert>
      ) : (
        <ChartCard title="Disponibles frente al stock mínimo" icon={TriangleAlert} exportName="reposicion">
          <MultiBar data={chart} keys={['Disponibles', 'Stock mínimo']} unit="discos" />
        </ChartCard>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Referencias agotadas" icon={PackageX} pad={false}>
          <LevelsTable rows={out} empty="No hay referencias agotadas." />
        </Card>
        <Card title="Referencias con stock bajo" icon={TriangleAlert} pad={false}>
          <LevelsTable rows={low} empty="No hay referencias con stock bajo." />
        </Card>
      </div>
    </>
  )
}
