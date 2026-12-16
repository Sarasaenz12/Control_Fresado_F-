import { ReportStats } from '../ReportStats'
import { useMemo } from 'react'
import { ArrowDownUp, FileSpreadsheet, Disc3, Trophy, CalendarRange } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Card, Kpi } from '../ui'
import { ChartCard, MultiBar } from '../charts'
import { aggregate, aggregateSeries, total } from '../../domain/analytics'
import { referenceFull } from '../../domain/inventory'
import { exportFilteredXlsx } from '../../services/exporter'
import { xlsDone } from './shared'
import { consumptionTable } from '../../domain/inventoryReports'

// ---------- Consumo mensual por referencia ----------
export function ConsumptionReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const series = aggregateSeries(s, 'outputs', 'fecha', 'referencia', f, 'mes')
  const pts = aggregate(s, 'outputs', 'fecha', f, 'mes')
  const months = pts.map((p) => p.key)
  const table = useMemo(() => consumptionTable(s, f, months.length), [s, f, months.length])
  const label = (k: string) => pts.find((p) => p.key === k)?.label ?? k
  const xlsRows = table.map((x) => ({
    label: referenceFull(s, x.id),
    ...Object.fromEntries(months.map((m) => [label(m), x.row[m] ?? 0])),
    Total: x.total,
    'Promedio mensual': x.avg,
  }))
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Discos entregados en el periodo" value={total(s, 'outputs', f)} icon={ArrowDownUp} tone="brand" />
        <Kpi label="Referencias consumidas" value={table.length} icon={Disc3} />
        <Kpi
          label="Mayor consumo"
          value={<span className="text-base">{table[0] ? `${referenceFull(s, table[0].id)} (${table[0].total})` : '—'}</span>}
          icon={Trophy}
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
                'consumo_mensual',
                undefined,
                [
                  { title: 'Consumo mensual por referencia', rows: xlsRows },
                  { title: 'Serie por mes', rows: series.data },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <ChartCard title="Consumo mensual por referencia" icon={CalendarRange} subtitle="Discos entregados a fresado por mes" exportName="consumo_mensual">
        <MultiBar data={series.data} keys={series.keys} stacked unit="discos" />
      </ChartCard>
      <Card title="Detalle por referencia y mes" icon={CalendarRange} pad={false}>
        {!table.length ? (
          <p className="p-4 text-sm text-ink-3">Sin entregas en el periodo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="px-4 py-2">Referencia</th>
                  {months.map((m) => (
                    <th key={m} className="px-3 py-2 text-right">
                      {label(m)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-4 py-2 text-right">Promedio mensual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {table.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2 font-medium">{referenceFull(s, x.id)}</td>
                    {months.map((m) => (
                      <td key={m} className="px-3 py-2 text-right tabular-nums">
                        {x.row[m] ?? '—'}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-bold">{x.total}</td>
                    <td className="px-4 py-2 text-right">{x.avg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
