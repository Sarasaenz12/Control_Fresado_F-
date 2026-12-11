// ===== Mis gráficas + constructor de gráficas personalizadas =====
import React, { useMemo, useState } from 'react'
import {
  Plus,
  PieChart,
  Copy,
  Trash2,
  PencilLine,
  LayoutDashboard,
  ArrowLeft,
  Save,
  FileSpreadsheet,
  BarChart3,
  BarChartHorizontal,
  LineChart,
  AreaChart,
  Table2,
  Donut,
  Info,
  Check,
} from 'lucide-react'
import type { ChartConfig, ChartType, Dimension, Filters, Granularity, Metric } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, Card, ConfirmDialog, Empty, Field, PageHeader, Segmented, Tabs, cx } from '../components/ui'
import { FilterBar } from '../components/FilterBar'
import { ChartCard, MultiBar, SeriesTable, SimpleChart } from '../components/charts'
import {
  AVG_METRICS,
  CHART_TYPES,
  DIMENSIONS,
  METRICS,
  aggregate,
  aggregateSeries,
  dimensionAllowed,
  isInventoryMetric,
  typeAllowed,
} from '../domain/analytics'
import { nowIso, uid } from '../domain/labels'
import { exportFilteredXlsx } from '../services/exporter'
import { stripEmpty } from './Dashboard'

const TYPE_ICON: Record<ChartType, React.ElementType> = {
  bar: BarChart3,
  hbar: BarChartHorizontal,
  line: LineChart,
  pie: PieChart,
  donut: Donut,
  area: AreaChart,
  table: Table2,
}

/** Restricciones adicionales cuando la gráfica se desglosa en series. */
function seriesTypeAllowed(t: ChartType, c: ChartConfig): string | null {
  if (!c.series) return typeAllowed(t, c.dimension, c.metric)
  if (t === 'pie' || t === 'donut') return 'Una gráfica circular no admite series desglosadas.'
  if (t === 'hbar') return 'Con series desglosadas usa barras verticales (apiladas).'
  return typeAllowed(t, c.dimension, c.metric)
}
export function seriesAllowed(c: Pick<ChartConfig, 'metric' | 'dimension'>, d: Dimension): string | null {
  if (d === c.dimension) return 'Ya es la agrupación principal.'
  return dimensionAllowed(c.metric, d)
}

/** Renderiza cualquier gráfica guardada (con o sin series) — compartido por dashboard, Mis gráficas y el constructor. */
export function ConfiguredChart({ c, filters, height }: { c: ChartConfig; filters?: Filters; height?: number }) {
  const { s } = useApp()
  const f = filters ?? stripEmpty(c.filters)
  const m = METRICS.find((x) => x.id === c.metric)!
  if (c.series) {
    const { data, keys } = aggregateSeries(s, c.metric, c.dimension, c.series, f, c.granularity)
    if (c.type === 'table') return <SeriesTable data={data} keys={keys} />
    return (
      <MultiBar data={data} keys={keys} height={height} stacked={!AVG_METRICS.includes(c.metric)} line={c.type === 'line' || c.type === 'area'} unit={m.unit} />
    )
  }
  return <SimpleChart data={aggregate(s, c.metric, c.dimension, f, c.granularity)} type={c.type} unit={m.unit} valueName={m.short} height={height} />
}
const chartSubtitle = (c: ChartConfig) =>
  `${METRICS.find((m) => m.id === c.metric)?.short} por ${DIMENSIONS.find((d) => d.id === c.dimension)?.label.toLowerCase()}${c.series ? ' y ' + DIMENSIONS.find((d) => d.id === c.series)?.label.toLowerCase() : ''}`

export function MyChartsPage() {
  const { s, act, toast } = useApp()
  const [del, setDel] = useState<ChartConfig | null>(null)
  const dup = (c: ChartConfig) => {
    const n = { ...c, id: uid('CH'), name: c.name + ' (copia)', onDashboard: false, createdAt: nowIso(), updatedAt: nowIso() }
    act.saveChart(n)
    toast({ tone: 'ok', title: 'Gráfica duplicada' })
  }
  return (
    <div className="anim-in">
      <PageHeader
        title="Mis gráficas"
        subtitle="Gráficas personalizadas creadas sin conocimientos técnicos."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => go('/graficas/nueva')}>
            Nueva gráfica
          </Button>
        }
      />
      <div className="mb-4">
        <Tabs
          value="mis"
          onChange={(v) => v === 'pre' && go('/reportes')}
          tabs={[
            { value: 'pre', label: 'Reportes prediseñados', icon: BarChart3 },
            { value: 'mis', label: 'Mis gráficas', count: s.charts.length },
          ]}
        />
      </div>
      {s.charts.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {s.charts.map((c) => (
            <ChartCard
              key={c.id}
              title={c.name}
              subtitle={<span className="flex flex-wrap items-center gap-1.5">{chartSubtitle(c)}</span>}
              action={
                <div className="flex">
                  <button
                    className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink"
                    title="Editar"
                    aria-label="Editar"
                    onClick={() => go('/graficas/' + c.id)}
                  >
                    <PencilLine className="h-4 w-4" />
                  </button>
                  <button className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink" title="Duplicar" aria-label="Duplicar" onClick={() => dup(c)}>
                    <Copy className="h-4 w-4" />
                  </button>
                  <button className="rounded-lg p-2 text-ink-3 hover:bg-bad-bg hover:text-bad" title="Eliminar" aria-label="Eliminar" onClick={() => setDel(c)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              }
            >
              <ConfiguredChart c={c} />
            </ChartCard>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon={PieChart}
            title="Aún no tienes gráficas"
            body="Crea tu primera gráfica eligiendo una métrica y una agrupación."
            action={
              <Button variant="primary" icon={Plus} onClick={() => go('/graficas/nueva')}>
                Nueva gráfica
              </Button>
            }
          />
        </div>
      )}
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Eliminar gráfica"
        confirmLabel="Eliminar"
        body={<>¿Eliminar «{del?.name}»? Solo se elimina la configuración de la gráfica; los datos no se modifican.</>}
        onConfirm={() => {
          act.deleteChart(del!.id)
          toast({ tone: 'ok', title: 'Gráfica eliminada' })
        }}
      />
    </div>
  )
}

export function ChartBuilder({ id }: { id?: string }) {
  const { s, act, toast } = useApp()
  const existing = s.charts.find((c) => c.id === id)
  const [c, setC] = useState<ChartConfig>(
    () =>
      existing ?? {
        id: uid('CH'),
        name: 'Nueva gráfica',
        metric: 'physical',
        dimension: 'procedimiento',
        type: 'bar',
        granularity: 'mes',
        filters: {},
        onDashboard: false,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
  )
  const [saved, setSaved] = useState(!!existing)
  const set = (p: Partial<ChartConfig>) => {
    setC((x) => fix({ ...x, ...p }))
    setSaved(false)
  }
  const data = useMemo(() => aggregate(s, c.metric, c.dimension, stripEmpty(c.filters), c.granularity), [s, c])
  const series = useMemo(() => (c.series ? aggregateSeries(s, c.metric, c.dimension, c.series, stripEmpty(c.filters), c.granularity) : null), [s, c])
  const metricInfo = METRICS.find((m) => m.id === c.metric)!
  const nameErr = !c.name.trim() ? 'Escribe un nombre.' : ''
  const save = () => {
    if (nameErr) return
    const n = { ...c, name: c.name.trim(), onDashboard: false, updatedAt: nowIso() }
    act.saveChart(n)
    setC(n)
    setSaved(true)
    toast({ tone: 'ok', title: 'Gráfica guardada', body: 'Ya aparece en Reportes › Mis gráficas.' })
    if (!id) go('/graficas/' + n.id)
  }
  return (
    <div className="anim-in">
      <button onClick={() => go('/graficas')} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Mis gráficas
      </button>
      <PageHeader
        title={existing ? 'Editar gráfica' : 'Constructor de gráficas'}
        subtitle="Configura y observa la vista previa en tiempo real."
        actions={
          <>
            <Button
              icon={FileSpreadsheet}
              onClick={() => {
                const n = exportFilteredXlsx(
                  s,
                  stripEmpty(c.filters),
                  c.name.replace(/\s+/g, '_'),
                  [{ title: c.name, data, valueName: metricInfo.short }],
                  series ? [{ title: 'Desglose', rows: series.data }] : undefined,
                  isInventoryMetric(c.metric),
                )
                toast({ tone: 'ok', title: 'Excel exportado', body: `${n} registros + resumen de la gráfica.` })
              }}
            >
              Exportar
            </Button>
            <Button variant="primary" icon={saved ? Check : Save} disabled={!!nameErr} onClick={() => save()}>
              {saved ? 'Guardada' : 'Guardar'}
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[400px_1fr]">
        <div className="space-y-4">
          <Card title="1 · Nombre">
            <Field label="Nombre de la gráfica" error={nameErr}>
              <input className="input" value={c.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
          </Card>
          <Card title="2 · Métrica">
            {[
              { t: 'Producción y fresado', l: METRICS.filter((m) => !isInventoryMetric(m.id)) },
              { t: 'Inventario de discos', l: METRICS.filter((m) => isInventoryMetric(m.id)) },
            ].map((g) => (
              <div key={g.t} className="mb-3 last:mb-0">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{g.t}</p>
                <div className="grid gap-1.5">
                  {g.l.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => set({ metric: m.id })}
                      className={cx(
                        'flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition',
                        c.metric === m.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                      )}
                    >
                      {m.label}
                      {c.metric === m.id && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </Card>
          <Card title="3 · Agrupar por">
            <div className="grid grid-cols-2 gap-1.5">
              {DIMENSIONS.map((d) => {
                const why = dimensionAllowed(c.metric, d.id)
                return (
                  <button
                    key={d.id}
                    disabled={!!why}
                    title={why ?? ''}
                    onClick={() => set({ dimension: d.id })}
                    className={cx(
                      'rounded-xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40',
                      c.dimension === d.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                    )}
                  >
                    {d.label}
                  </button>
                )
              })}
            </div>
            {c.dimension === 'fecha' && (
              <div className="mt-3">
                <Segmented
                  value={c.granularity}
                  onChange={(g: Granularity) => set({ granularity: g })}
                  options={[
                    { value: 'dia', label: 'Día' },
                    { value: 'semana', label: 'Semana' },
                    { value: 'mes', label: 'Mes' },
                    { value: 'anio', label: 'Año' },
                  ]}
                />
              </div>
            )}
            <p className="mt-3 flex gap-1.5 text-[11px] text-ink-3">
              <Info className="h-3.5 w-3.5 shrink-0" />
              Las combinaciones que producirían gráficas engañosas aparecen deshabilitadas (pasa el cursor para ver el motivo).
            </p>
            <div className="mt-4 border-t border-line pt-3">
              <span className="label">Desglosar por (opcional)</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => set({ series: undefined })}
                  className={cx(
                    'rounded-xl border px-3 py-2 text-left text-sm transition',
                    !c.series ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                  )}
                >
                  Sin desglose
                </button>
                {DIMENSIONS.filter((d) => d.id !== 'fecha').map((d) => {
                  const why = seriesAllowed(c, d.id)
                  return (
                    <button
                      key={d.id}
                      disabled={!!why}
                      title={why ?? ''}
                      onClick={() => set({ series: d.id })}
                      className={cx(
                        'rounded-xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40',
                        c.series === d.id ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line hover:border-brand/40',
                      )}
                    >
                      {d.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </Card>
          <Card title="4 · Tipo de gráfica">
            <div className="grid grid-cols-4 gap-1.5">
              {CHART_TYPES.map((t) => {
                const why = seriesTypeAllowed(t.id, c)
                const I = TYPE_ICON[t.id]
                return (
                  <button
                    key={t.id}
                    disabled={!!why}
                    title={why ?? t.label}
                    onClick={() => set({ type: t.id })}
                    className={cx(
                      'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[10px] font-medium transition disabled:cursor-not-allowed disabled:opacity-30',
                      c.type === t.id ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2 hover:border-brand/40',
                    )}
                  >
                    <I className="h-5 w-5" />
                    {t.label}
                  </button>
                )
              })}
            </div>
          </Card>
          <Card title="5 · Filtros">
            <FilterBar
              s={s}
              value={c.filters}
              onChange={(f: Filters) => set({ filters: f })}
              keys={
                isInventoryMetric(c.metric)
                  ? ['fecha', 'area', 'material', 'dtype', 'brand', 'color', 'thickness', 'reference']
                  : ['fecha', 'area', 'material', 'procedure', 'brand', 'dtype', 'color', 'thickness', 'reference', 'client', 'disc', 'status']
              }
            />
          </Card>
        </div>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <ChartCard
            title={c.name || 'Sin nombre'}
            exportName={c.name}
            subtitle={`${metricInfo.label} · ${DIMENSIONS.find((d) => d.id === c.dimension)?.label}${c.series ? ' · desglosado por ' + DIMENSIONS.find((d) => d.id === c.series)?.label.toLowerCase() : ''}${Object.values(c.filters).some(Boolean) ? ' · con filtros' : ''}`}
            icon={TYPE_ICON[c.type]}
          >
            <ConfiguredChart c={c} height={380} />
          </ChartCard>
          {['stock', 'low_refs', 'out_refs'].includes(c.metric) && (
            <div className="mt-3">
              <Alert tone="info">Es la foto actual del inventario (según el stock mínimo configurado); el filtro de periodo no la modifica.</Alert>
            </div>
          )}
          {c.metric === 'units_per_disc' && (
            <div className="mt-3">
              <Alert tone="info">
                Promedio de unidades fresadas (válidas y reprocesos) por disco entregado. Agrupa por disco para ver las unidades de cada uno.
              </Alert>
            </div>
          )}
          {c.metric === 'usage_days' && (
            <div className="mt-3">
              <Alert tone="info">Promedio de días entre la entrega y la fecha final, solo para discos retirados con ambas fechas registradas.</Alert>
            </div>
          )}
          <div className="mt-3">
            <Alert tone="info">
              Vista previa en tiempo real con los registros vigentes. Guarda para reutilizarla y agrégala al dashboard para verla junto a los indicadores.
            </Alert>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Ajusta automáticamente selecciones incompatibles. */
function fix(c: ChartConfig): ChartConfig {
  let n = { ...c }
  if (dimensionAllowed(n.metric, n.dimension)) n.dimension = DIMENSIONS.find((d) => !dimensionAllowed(n.metric, d.id))!.id
  if (n.series && seriesAllowed(n, n.series)) n.series = undefined
  if (seriesTypeAllowed(n.type, n)) n.type = n.series ? 'bar' : n.dimension === 'fecha' ? 'line' : 'bar'
  return n
}
