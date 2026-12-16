import { ReportStats } from '../ReportStats'
import { useMemo } from 'react'
import { Timer, FileSpreadsheet, Disc3, Archive, Building2, Hourglass, Layers } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, Button, Card, DataTable, Kpi } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { aggregate, total } from '../../domain/analytics'
import { referenceFull } from '../../domain/inventory'
import { today } from '../../domain/labels'
import { exportFilteredXlsx } from '../../services/exporter'
import { nm } from '../domain'
import { xlsDone } from './shared'
import { cycleRows } from '../../domain/inventoryReports'

// ---------- Ciclo de utilización ----------
export function CycleReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const retired = aggregate(s, 'retired', 'fecha', f, 'mes')
  const avgByRef = aggregate(s, 'usage_days', 'referencia', f)
  const avgByMat = aggregate(s, 'usage_days', 'material', f)
  const avg = total(s, 'usage_days', f)
  const area = aggregate(s, 'outputs', 'area', f)
  const perDisc = useMemo(() => cycleRows(s, f, today()), [s, f])
  return (
    <>
      <ReportStats cols={5}>
        <Kpi label="Discos retirados en el periodo" value={total(s, 'retired', f)} icon={Archive} />
        <Kpi
          label="Unidades fresadas por disco"
          value={perDisc.length ? Math.round((perDisc.reduce((a, x) => a + x.units, 0) / perDisc.length) * 10) / 10 : '—'}
          icon={Layers}
          hint="Promedio en el periodo"
        />
        <Kpi label="Duración promedio de utilización" value={avg ? `${avg} días` : '—'} icon={Hourglass} hint="Solo discos con entrega y fecha final" />
        <Kpi label="Discos con trabajos" value={perDisc.length} icon={Disc3} />
        <Kpi
          label="Entregas por área"
          value={<span className="text-base">{area.map((p) => `${p.label} ${p.value}`).join(' · ') || '—'}</span>}
          icon={Building2}
        />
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
                'ciclo_discos',
                [
                  { title: 'Retirados por mes', data: retired, valueName: 'Discos' },
                  { title: 'Duración por referencia', data: avgByRef, valueName: 'Días promedio' },
                ],
                [
                  {
                    title: 'Unidades por disco',
                    rows: perDisc.map((x) => ({
                      label: x.d.number ?? 'Sin número',
                      Referencia: x.d.reference ? referenceFull(s, x.d.reference) : '',
                      Unidades: x.units,
                      Reprocesos: x.reps,
                      Días: x.days ?? '',
                    })),
                  },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Discos retirados por mes" icon={Archive} exportName="retirados_mes">
          <SimpleChart data={retired} type="bar" unit="discos" valueName="Retirados" />
        </ChartCard>
        <ChartCard title="Duración promedio por referencia" icon={Timer} exportName="duracion_referencia">
          <SimpleChart data={avgByRef} type="hbar" unit="días" valueName="Días promedio" />
        </ChartCard>
        <ChartCard title="Duración promedio por material" icon={Timer} exportName="duracion_material">
          <SimpleChart data={avgByMat} type="bar" unit="días" valueName="Días promedio" />
        </ChartCard>
        <ChartCard title="Discos entregados: clínica y laboratorio" icon={Building2} exportName="clinica_laboratorio">
          <SimpleChart data={area} type="donut" unit="discos" />
        </ChartCard>
      </div>
      <Card
        title="Unidades fresadas y reprocesos por disco"
        icon={Disc3}
        pad={false}
        subtitle="Producción registrada en el periodo. No se estima desgaste ni capacidad restante."
      >
        <DataTable
          rows={perDisc}
          rowKey={(x) => x.d.id}
          pageSize={10}
          empty="Sin trabajos en el periodo."
          columns={[
            {
              key: 'n',
              label: 'Disco',
              render: (x) => (
                <a href={'#/discos/' + x.d.id} className="font-semibold text-accent-600 hover:underline">
                  {x.d.number ?? 'Sin número'}
                </a>
              ),
            },
            {
              key: 'r',
              label: 'Referencia',
              render: (x) =>
                x.d.reference ? referenceFull(s, x.d.reference) : `${nm(s.catalogs.materials, x.d.material)} · ${nm(s.catalogs.brands, x.d.brand)}`,
            },
            { key: 'a', label: 'Área', render: (x) => nm(s.catalogs.areas, x.d.area) },
            { key: 'u', label: 'Unidades', align: 'right', render: (x) => <b>{x.units}</b> },
            { key: 'p', label: 'Reprocesos', align: 'right', render: (x) => (x.reps ? <Badge tone="warn">{x.reps}</Badge> : '0') },
            { key: 'd', label: 'Días de uso', align: 'right', render: (x) => x.days ?? '—' },
          ]}
          mobileCard={(x) => (
            <div className="flex items-center justify-between">
              <span>
                <b>{x.d.number ?? 'Sin número'}</b>
                <span className="block text-xs text-ink-3">{x.d.reference ? referenceFull(s, x.d.reference) : ''}</span>
              </span>
              <span className="text-right text-sm">
                <b>{x.units} u.</b>
                <span className="block text-xs text-ink-3">
                  {x.reps} reprocesos · {x.days ?? '—'} días
                </span>
              </span>
            </div>
          )}
        />
      </Card>
    </>
  )
}
