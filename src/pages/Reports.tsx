// ===== Reportes prediseñados =====
import React, { useMemo, useState } from 'react'
import {
  SlidersHorizontal,
  X,
  BarChart3,
  TrendingUp,
  Layers,
  Palette,
  Ruler,
  Tag,
  Building2,
  Disc3,
  Stethoscope,
  ClipboardCheck,
  AlertTriangle,
  RotateCcw,
  GitCompare,
  FileSpreadsheet,
  Printer,
  Wand2,
} from 'lucide-react'
import type { Dimension, Filters, Granularity, Metric } from '../models/types'
import { go, useApp } from '../store/store'
import { Badge, Button, Card, Kpi, PageHeader, Segmented, Select, Tabs, cx } from '../components/ui'
import { FilterBar, PeriodRange, activeFilterChips, type FilterKey } from '../components/FilterBar'
import { ChartCard, MultiBar, SimpleChart } from '../components/charts'
import { METRICS, aggregate, isInventoryMetric, total, dimLabel, type Point } from '../domain/analytics'
import { exportFilteredXlsx, exportPdf } from '../services/exporter'
import { fdate, today } from '../domain/labels'
import { brand } from '../theme/brand'
import { ConsumptionReport, CycleReport, FlowReport, MonthlyReport, RestockReport, StockReport } from './InventoryReports'
import { TriangleAlert, CalendarRange } from 'lucide-react'
import { Boxes, ArrowDownUp, Timer, CalendarDays } from 'lucide-react'
import { PieChart, PencilLine } from 'lucide-react'
import { ConfiguredChart } from './ChartBuilder'
import { ReportStats, SummarySlot } from '../components/ReportStats'
import { stripEmpty } from './Dashboard'

type R =
  | 'produccion'
  | 'procedimiento'
  | 'material'
  | 'color'
  | 'espesor'
  | 'marca'
  | 'area'
  | 'disco'
  | 'cliente'
  | 'ordenes'
  | 'discrepancias'
  | 'reprocesos'
  | 'comparacion'
  | 'existencias'
  | 'reposicion'
  | 'flujo'
  | 'consumo'
  | 'ciclo'
  | 'mensual'
const REPORTS: { id: R; label: string; icon: React.ElementType; group: string }[] = [
  { id: 'produccion', label: 'Producción', icon: TrendingUp, group: 'Producción' },
  { id: 'procedimiento', label: 'Por procedimiento', icon: BarChart3, group: 'Fresados' },
  { id: 'material', label: 'Por material', icon: Layers, group: 'Fresados' },
  { id: 'color', label: 'Por color', icon: Palette, group: 'Fresados' },
  { id: 'espesor', label: 'Por altura', icon: Ruler, group: 'Fresados' },
  { id: 'marca', label: 'Por marca', icon: Tag, group: 'Fresados' },
  { id: 'area', label: 'Clínica y laboratorio', icon: Building2, group: 'Fresados' },
  { id: 'disco', label: 'Discos más utilizados', icon: Disc3, group: 'Fresados' },
  { id: 'cliente', label: 'Trabajos por cliente', icon: Stethoscope, group: 'Fresados' },
  { id: 'ordenes', label: 'Órdenes verificadas', icon: ClipboardCheck, group: 'Control' },
  { id: 'discrepancias', label: 'Discrepancias', icon: AlertTriangle, group: 'Control' },
  { id: 'reprocesos', label: 'Reprocesos', icon: RotateCcw, group: 'Control' },
  { id: 'comparacion', label: 'Comparación entre periodos', icon: GitCompare, group: 'Análisis' },
  { id: 'mensual', label: 'Informe mensual', icon: CalendarDays, group: 'Análisis' },
  { id: 'existencias', label: 'Existencias por referencia', icon: Boxes, group: 'Inventario' },
  { id: 'reposicion', label: 'Stock bajo y agotadas', icon: TriangleAlert, group: 'Inventario' },
  { id: 'flujo', label: 'Ingresos y salidas', icon: ArrowDownUp, group: 'Inventario' },
  { id: 'consumo', label: 'Consumo mensual por referencia', icon: CalendarRange, group: 'Inventario' },
  { id: 'ciclo', label: 'Retiros, duración y unidades por disco', icon: Timer, group: 'Inventario' },
]
const GROUPS = [...new Set(REPORTS.map((x) => x.group))]
const INV: R[] = ['existencias', 'reposicion', 'flujo', 'consumo', 'ciclo']
const DIM: Partial<Record<string, Dimension>> = {
  procedimiento: 'procedimiento',
  material: 'material',
  color: 'color',
  espesor: 'espesor',
  marca: 'marca',
  area: 'area',
  disco: 'disco',
  cliente: 'cliente',
}

export function ReportsPage() {
  const { s, toast } = useApp()
  const [r, setR] = useState<R | string>('produccion')
  const mine = s.charts.find((c) => c.id === r)
  const [f, setF] = useState<Filters>({ from: today().slice(0, 4) + '-01-01' })
  const [g, setG] = useState<Granularity>('mes')
  const [metric, setMetric] = useState<'physical' | 'valid'>('physical')
  const meta = REPORTS.find((x) => x.id === r) ?? { id: 'produccion' as R, label: mine?.name ?? 'Mi gráfica', icon: PieChart, group: 'Mis gráficas' }
  const keys: FilterKey[] = mine
    ? isInventoryMetric(mine.metric)
      ? ['fecha', 'area', 'material', 'dtype', 'brand', 'color', 'thickness', 'reference']
      : ['fecha', 'area', 'procedure', 'material', 'brand', 'color', 'thickness', 'client', 'disc']
    : INV.includes(r as R)
      ? ['fecha', 'area', 'material', 'dtype', 'brand', 'color', 'thickness', 'reference']
      : ['fecha', 'area', 'procedure', 'material', 'brand', 'color', 'thickness', 'client', 'disc']
  const [showFilters, setShowFilters] = useState(false)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const chips = activeFilterChips(s, f, keys)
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
        <label className="no-print block lg:hidden">
          <span className="label">Reporte</span>
          <select className="input" value={r} onChange={(e) => setR(e.target.value)}>
            {GROUPS.map((gr) => (
              <optgroup key={gr} label={gr}>
                {REPORTS.filter((x) => x.group === gr).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {s.charts.length > 0 && (
              <optgroup label="Mis gráficas">
                {s.charts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <nav className="no-print hidden min-w-0 lg:block">
          <div className="space-y-0.5">
            {REPORTS.map((x, i) => (
              <React.Fragment key={x.id}>
                {(i === 0 || REPORTS[i - 1].group !== x.group) && (
                  <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3 first:pt-0">{x.group}</p>
                )}
                <button
                  onClick={() => setR(x.id)}
                  className={cx(
                    'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition',
                    r === x.id ? 'bg-brand text-white' : 'text-ink-2 hover:bg-canvas',
                  )}
                >
                  <x.icon className="h-4 w-4" />
                  {x.label}
                </button>
              </React.Fragment>
            ))}
            {s.charts.length > 0 && <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">Mis gráficas</p>}
            {s.charts.map((c) => (
              <button
                key={c.id}
                onClick={() => setR(c.id)}
                className={cx(
                  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition',
                  r === c.id ? 'bg-brand text-white' : 'text-ink-2 hover:bg-canvas',
                )}
              >
                <PieChart className="h-4 w-4 shrink-0" />
                <span className="truncate">{c.name}</span>
              </button>
            ))}
          </div>
        </nav>
        <div className="min-w-0 space-y-4">
          <div className="card p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <meta.icon className="h-5 w-5 text-brand" />
                {meta.label}
              </h2>
              <div className={cx('no-print flex gap-2', (INV.includes(r as R) || r === 'mensual' || mine) && 'hidden')}>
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
            {r !== 'mensual' && (
              <div className="no-print">
                <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
                  <PeriodRange value={f} onChange={setF} />
                  <Button
                    icon={SlidersHorizontal}
                    onClick={() => setShowFilters(!showFilters)}
                    aria-expanded={showFilters}
                    className={cx('col-span-2 sm:col-span-1', chips.length > 0 && 'border-brand text-brand')}
                  >
                    Filtros{chips.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{chips.length}</span>}
                  </Button>
                </div>
                {showFilters && (
                  <div className="mt-3 rounded-xl bg-canvas/60 p-3 anim-in">
                    <FilterBar
                      s={s}
                      value={{ ...f, from: undefined, to: undefined }}
                      onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
                      keys={keys.filter((k) => k !== 'fecha')}
                    />
                  </div>
                )}
                {chips.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {chips.map(([k, label, val]) => (
                      <button
                        key={k}
                        onClick={() => setF({ ...f, [k]: undefined })}
                        title={`Quitar filtro ${label}`}
                        className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
                      >
                        {label}: {val}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                    <button onClick={() => setF({ from: f.from, to: f.to })} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
                      Limpiar
                    </button>
                  </div>
                )}
              </div>
            )}
            <div ref={setSlot} className="empty:hidden mt-4 border-t border-line pt-4" />
            <p className="mt-2 hidden text-xs text-ink-3 print:block">
              Filtros:{' '}
              {Object.entries(f)
                .filter(([, v]) => v)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' · ') || 'ninguno'}{' '}
              · generado {fdate(today())}
            </p>
          </div>
          <SummarySlot.Provider value={slot}>
            {r === 'produccion' && <Production f={f} g={g} setG={setG} />}
            {DIM[r] && <DimReport f={f} dim={DIM[r]!} metric={metric} setMetric={setMetric} title={meta.label} />}
            {r === 'ordenes' && <OrdersReport f={f} />}
            {r === 'discrepancias' && <DiscReport f={f} />}
            {r === 'reprocesos' && <RepReport f={f} />}
            {r === 'comparacion' && <Compare f={f} />}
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

function Production({ f, g, setG }: { f: Filters; g: Granularity; setG: (g: Granularity) => void }) {
  const { s } = useApp()
  const ph = aggregate(s, 'physical', 'fecha', f, g),
    va = aggregate(s, 'valid', 'fecha', f, g)
  const rows = ph.map((p) => ({ label: p.label, 'Unidades físicas': p.value, 'Unidades válidas': va.find((v) => v.key === p.key)?.value ?? 0 }))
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

function DimReport({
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
      <DataCard
        headers={['Grupo', 'Unidades', '%', dim === 'disco' ? '' : 'Discos distintos']}
        rows={data.map((d) => [
          d.label,
          d.value,
          totalU ? Math.round((d.value / totalU) * 100) + '%' : '0%',
          dim === 'disco' ? '' : (discs.find((x) => x.key === d.key)?.value ?? 0),
        ])}
      />
      <ChartCard title="Evolución mensual con estos filtros" icon={TrendingUp}>
        <SimpleChart data={evo} type="line" unit="u." valueName="Unidades" height={220} />
      </ChartCard>
    </>
  )
}

function OrdersReport({ f }: { f: Filters }) {
  const { s } = useApp()
  const byStatus = aggregate(s, 'orders', 'estado', f)
  const byDate = aggregate(s, 'orders', 'fecha', { ...f, status: 'completa' }, 'mes')
  const byClient = aggregate(s, 'orders', 'cliente', f)
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Órdenes por estado de verificación" icon={ClipboardCheck}>
          <SimpleChart data={byStatus} type="donut" valueName="Órdenes" />
        </ChartCard>
        <ChartCard title="Órdenes completas por mes de creación" icon={TrendingUp}>
          <SimpleChart data={byDate} type="bar" valueName="Órdenes" />
        </ChartCard>
      </div>
      <ChartCard title="Órdenes por cliente" icon={Stethoscope}>
        <SimpleChart data={byClient} type="hbar" valueName="Órdenes" />
      </ChartCard>
      <DataCard headers={['Estado', 'Órdenes']} rows={byStatus.map((d) => [d.label, d.value])} />
    </>
  )
}

function DiscReport({ f }: { f: Filters }) {
  const { s } = useApp()
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Discrepancias registradas" value={total(s, 'discrepancies', f)} icon={AlertTriangle} tone="bad" />
        <Kpi label="Abiertas" value={total(s, 'discrepancies', { ...f, status: 'abierta' as Filters['status'] })} icon={AlertTriangle} tone="warn" />
        <Kpi label="Resueltas" value={total(s, 'discrepancies', { ...f, status: 'resuelta' as Filters['status'] })} icon={ClipboardCheck} tone="ok" />
      </ReportStats>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Evolución de discrepancias" icon={TrendingUp}>
          <SimpleChart data={aggregate(s, 'discrepancies', 'fecha', f, 'mes')} type="line" valueName="Discrepancias" color="#B44E6C" />
        </ChartCard>
        <ChartCard title="Por procedimiento" icon={BarChart3}>
          <SimpleChart data={aggregate(s, 'discrepancies', 'procedimiento', f)} type="bar" valueName="Discrepancias" color="#B44E6C" />
        </ChartCard>
      </div>
    </>
  )
}

function RepReport({ f }: { f: Filters }) {
  const { s } = useApp()
  const [dim, setDim] = useState<Dimension>('motivo')
  const data = aggregate(s, 'reprocesses', dim, f)
  return (
    <>
      <ChartCard
        title="Reprocesos"
        icon={RotateCcw}
        action={
          <Select
            value={dim}
            onChange={(v) => setDim(v as Dimension)}
            options={[
              { value: 'motivo', label: 'Por motivo' },
              { value: 'procedimiento', label: 'Por procedimiento' },
              { value: 'material', label: 'Por material' },
              { value: 'disco', label: 'Por disco' },
              { value: 'fecha', label: 'Por periodo' },
            ]}
            className="h-8 w-40 text-xs"
          />
        }
      >
        <SimpleChart data={data} type={dim === 'fecha' ? 'line' : 'hbar'} valueName="Reprocesos" color="#AA7838" />
      </ChartCard>
      <DataCard headers={['Grupo', 'Reprocesos']} rows={data.map((d) => [d.label, d.value])} />
    </>
  )
}

function Compare({ f }: { f: Filters }) {
  const { s } = useApp()
  const m = (d: Date, add: number) => {
    const x = new Date(d.getFullYear(), d.getMonth() + add, 1)
    return x.toISOString().slice(0, 10)
  }
  const now = new Date()
  const [a, setA] = useState({ from: m(now, -1), to: m(now, 0) })
  const [b, setB] = useState({ from: m(now, -2), to: m(now, -1) })
  const [metric, setMetric] = useState<Metric>('physical')
  const [dim, setDim] = useState<Dimension>('procedimiento')
  const base = { ...f, from: undefined, to: undefined }
  const da = aggregate(s, metric, dim, { ...base, ...a }),
    db = aggregate(s, metric, dim, { ...base, ...b })
  const keys = [...new Set([...da, ...db].map((x) => x.key))]
  const rows = keys.map((k) => {
    const va = da.find((x) => x.key === k)?.value ?? 0,
      vb = db.find((x) => x.key === k)?.value ?? 0
    return { label: dimLabel(s, dim, k), 'Periodo A': va, 'Periodo B': vb, delta: vb ? Math.round(((va - vb) / vb) * 100) : null }
  })
  const ta = da.reduce((x, y) => x + y.value, 0),
    tb = db.reduce((x, y) => x + y.value, 0)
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
        <Kpi
          label="Variación"
          value={tb ? `${ta >= tb ? '+' : ''}${Math.round(((ta - tb) / tb) * 100)}%` : '—'}
          icon={GitCompare}
          tone={ta >= tb ? 'ok' : 'bad'}
        />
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

function DataCard({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <Card title="Tabla de datos" pad={false}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-line bg-canvas/60">
            <tr>
              {headers.filter(Boolean).map((h, i) => (
                <th key={h} className={cx('th', i > 0 && 'text-right')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.length ? (
              rows.map((r, i) => (
                <tr key={i}>
                  {r.slice(0, headers.filter(Boolean).length).map((c, j) => (
                    <td key={j} className={cx('td', j > 0 && 'text-right tabular-nums', j === 1 && 'font-semibold')}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="td text-center text-ink-3" colSpan={headers.length}>
                  Sin datos con los filtros seleccionados
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
