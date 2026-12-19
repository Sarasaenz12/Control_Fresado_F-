// ===== Reportes prediseñados =====
import { useState } from 'react'
import { ReportsFromApi } from '../components/reports-api'
import { USE_API } from '../services/dataSource'
import { BarChart3, FileSpreadsheet, PencilLine, PieChart, Printer } from 'lucide-react'
import type { Filters, Granularity } from '../models/types'
import { go, useApp } from '../store/store'
import { Button, PageHeader, Tabs, cx } from '../components/ui'
import { ChartCard } from '../components/charts'
import { METRICS, aggregate, type Point } from '../domain/analytics'
import { exportFilteredXlsx, exportPdf } from '../services/exporter'
import { fdate, today } from '../domain/labels'
import { printableFilters } from '../domain/reportsView'
import {
  CompareReport,
  ConsumptionReport,
  CycleReport,
  DIM,
  DimensionReport,
  DiscrepanciesReport,
  FlowReport,
  MonthlyReport,
  OrdersReport,
  REPORTS,
  ReportsMenu,
  ProductionReport,
  ReprocessesReport,
  RestockReport,
  StockReport,
  isInventoryReport,
  reportFilterKeys,
  type ReportId,
} from '../components/reports'
import { ConfiguredChart } from '../components/chart-builder'
import { PeriodFilters } from '../components/PeriodFilters'
import { SummarySlot } from '../components/ReportStats'
import { stripEmpty } from '../domain/chartConfig'

/** En modo API los reportes salen del servidor; en local, del almacén del prototipo. */
export function ReportsPage() {
  return USE_API ? <ReportsFromApi /> : <ReportsLocalPage />
}

function ReportsLocalPage() {
  const { s, toast } = useApp()
  const [r, setR] = useState<ReportId | string>('produccion')
  const mine = s.charts.find((c) => c.id === r)
  const [f, setF] = useState<Filters>({ from: today().slice(0, 4) + '-01-01' })
  const [g, setG] = useState<Granularity>('mes')
  const [metric, setMetric] = useState<'physical' | 'valid'>('physical')
  const meta = REPORTS.find((x) => x.id === r) ?? { id: 'produccion' as ReportId, label: mine?.name ?? 'Mi gráfica', icon: PieChart, group: 'Mis gráficas' }
  const keys = reportFilterKeys(r, mine?.metric)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const xls = (summary: { title: string; data: Point[]; valueName: string }[]) => {
    const n = exportFilteredXlsx(s, f, 'reporte_' + r, summary)
    toast({ tone: 'ok', title: 'Excel generado', body: `${n} registros detallados con los filtros aplicados.` })
  }

  return (
    <div className="anim-in">
      <PageHeader title="Estadísticas y reportes" subtitle="Reportes prediseñados con filtros dinámicos. Todos reflejan los registros vigentes." />
      <div className="no-print mb-4">
        <Tabs
          value="pre"
          onChange={(v) => v === 'mis' && go('/graficas')}
          tabs={[
            { value: 'pre', label: 'Reportes prediseñados', icon: BarChart3 },
            { value: 'mis', label: 'Mis gráficas', count: s.charts.length },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <ReportsMenu value={r} onChange={setR} charts={s.charts} />
        <div className="min-w-0 space-y-4">
          <div className="card p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <meta.icon className="h-5 w-5 text-brand" />
                {meta.label}
              </h2>
              <div className={cx('no-print flex gap-2', (isInventoryReport(r) || r === 'mensual' || mine) && 'hidden')}>
                <Button
                  size="sm"
                  icon={FileSpreadsheet}
                  onClick={() => xls(DIM[r] ? [{ title: meta.label, data: aggregate(s, metric, DIM[r]!, f), valueName: 'Unidades' }] : [])}
                >
                  Excel
                </Button>
                <Button size="sm" icon={Printer} onClick={exportPdf}>
                  PDF
                </Button>
              </div>
            </div>
            {r !== 'mensual' && <PeriodFilters f={f} setF={setF} keys={keys} />}
            <div ref={setSlot} className="empty:hidden mt-4 border-t border-line pt-4" />
            <p className="mt-2 hidden text-xs text-ink-3 print:block">
              Filtros: {printableFilters(f)} · generado {fdate(today())}
            </p>
          </div>
          <SummarySlot.Provider value={slot}>
            {r === 'produccion' && <ProductionReport f={f} g={g} setG={setG} />}
            {DIM[r] && <DimensionReport f={f} dim={DIM[r]!} metric={metric} setMetric={setMetric} title={meta.label} />}
            {r === 'ordenes' && <OrdersReport f={f} />}
            {r === 'discrepancias' && <DiscrepanciesReport f={f} />}
            {r === 'reprocesos' && <ReprocessesReport f={f} />}
            {r === 'comparacion' && <CompareReport f={f} />}
            {mine && (
              <ChartCard
                title={mine.name}
                icon={PieChart}
                subtitle={METRICS.find((m) => m.id === mine.metric)?.label + ' · filtros propios de la gráfica + filtros del reporte'}
                action={
                  <button
                    onClick={() => go('/graficas/' + mine.id)}
                    className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink"
                    aria-label="Editar gráfica"
                    title="Editar gráfica"
                  >
                    <PencilLine className="h-4 w-4" />
                  </button>
                }
              >
                <ConfiguredChart c={mine} filters={{ ...f, ...stripEmpty(mine.filters) }} height={360} />
              </ChartCard>
            )}
            {r === 'existencias' && <StockReport f={f} />}
            {r === 'reposicion' && <RestockReport f={f} />}
            {r === 'flujo' && <FlowReport f={f} g={g} setG={setG} />}
            {r === 'consumo' && <ConsumptionReport f={f} />}
            {r === 'ciclo' && <CycleReport f={f} />}
            {r === 'mensual' && <MonthlyReport />}
          </SummarySlot.Provider>
        </div>
      </div>
    </div>
  )
}
