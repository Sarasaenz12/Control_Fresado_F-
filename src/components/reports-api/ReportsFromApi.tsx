// ===== Reportes, desde el servidor =====
// Un menú de reportes; el periodo (si el reporte lo usa) y el Excel, que genera el servidor con las mismas cifras.
import { useState } from 'react'
import { BarChart3, FileSpreadsheet, PieChart } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Button, Field, PageHeader, Tabs, cx } from '../ui'
import { errorMessage } from '../QueryState'
import { today } from '../../domain/labels'
import type { Granularity } from '../../domain/homeApi'
import { REPORTS_API, reportFileName, yearToDate, type DayRange, type ReportApiId } from '../../domain/reportsApi'
import { downloadReport } from '../../services/queries/reports'
import { saveBlob } from '../../services/download'
import { GroupBody, InUseBody, MovementsBody, ProductionBody, PurchasesBody, StockBody, UsageBody } from './ReportBodies'

export function ReportsFromApi() {
  const { toast } = useApp()
  const [id, setId] = useState<ReportApiId>('produccion')
  const [range, setRange] = useState<DayRange>(() => yearToDate(today()))
  const [g, setG] = useState<Granularity>('mes')
  const [busy, setBusy] = useState(false)
  const report = REPORTS_API.find((r) => r.id === id)!
  const badRange = report.period && (!range.from || !range.to || range.from > range.to)

  const excel = async () => {
    setBusy(true)
    try {
      saveBlob(await downloadReport(id, range), reportFileName(id, range))
      toast({ tone: 'ok', title: 'Excel generado', body: report.label })
    } catch (e) {
      toast({ tone: 'bad', title: 'No se pudo generar el Excel', body: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="anim-in">
      <PageHeader title="Estadísticas y reportes" subtitle="Calculados por el servidor con los registros vigentes." />
      <div className="mb-4">
        <Tabs
          value="pre"
          onChange={(v) => v === 'mis' && go('/graficas')}
          tabs={[
            { value: 'pre', label: 'Reportes', icon: BarChart3 },
            { value: 'mis', label: 'Mis gráficas', icon: PieChart },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Reportes" className="card p-2">
          {(['Producción', 'Inventario'] as const).map((group) => (
            <div key={group} className="mb-2">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-3">{group}</p>
              {REPORTS_API.filter((r) => r.group === group).map((r) => (
                <button
                  key={r.id}
                  onClick={() => setId(r.id)}
                  aria-current={r.id === id ? 'page' : undefined}
                  className={cx(
                    'block w-full rounded-lg px-3 py-2 text-left text-sm',
                    r.id === id ? 'bg-brand/10 font-semibold text-brand' : 'hover:bg-canvas',
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 space-y-4">
          <div className="card flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
            <h2 className="text-lg font-semibold">{report.label}</h2>
            <div className="flex flex-wrap items-end gap-2">
              {report.period ? (
                <>
                  <Field label="Desde" className="w-40">
                    <input type="date" className="input" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
                  </Field>
                  <Field label="Hasta" className="w-40">
                    <input type="date" className="input" value={range.to} max={today()} onChange={(e) => setRange({ ...range, to: e.target.value })} />
                  </Field>
                </>
              ) : (
                <p className="text-sm text-ink-3">Estado de ahora</p>
              )}
              <Button icon={FileSpreadsheet} loading={busy} disabled={badRange} onClick={excel}>
                Excel
              </Button>
            </div>
          </div>
          {badRange ? (
            <p className="card p-4 text-sm text-bad">Elige un periodo válido: «Desde» no puede ser posterior a «Hasta».</p>
          ) : (
            <ReportBody id={id} range={range} g={g} setG={setG} />
          )}
        </div>
      </div>
    </div>
  )
}

function ReportBody({ id, range, g, setG }: { id: ReportApiId; range: DayRange; g: Granularity; setG: (g: Granularity) => void }) {
  switch (id) {
    case 'produccion':
      return <ProductionBody range={range} g={g} setG={setG} />
    case 'area':
    case 'material':
    case 'procedimiento':
      return <GroupBody id={id} range={range} />
    case 'existencias':
      return <StockBody />
    case 'en-uso':
      return <InUseBody />
    case 'movimientos':
      return <MovementsBody range={range} />
    case 'tiempos':
      return <UsageBody range={range} />
    case 'compras':
      return <PurchasesBody range={range} />
  }
}
