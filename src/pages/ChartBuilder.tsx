// ===== Mis gráficas + constructor de gráficas personalizadas =====
import { useMemo, useState } from 'react'
import { ChartBuilderFromApi, MyChartsFromApi } from '../components/charts-api'
import { USE_API } from '../services/dataSource'
import { ArrowLeft, BarChart3, Check, FileSpreadsheet, PieChart, Plus, Save } from 'lucide-react'
import type { ChartConfig, Filters } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Button, Card, ConfirmDialog, Empty, Field, PageHeader, Tabs } from '../components/ui'
import { FilterBar } from '../components/FilterBar'
import { ChartCard } from '../components/charts'
import { ChartTile, ConfiguredChart, GroupingPicker, MetricPicker, TYPE_ICON, TypePicker, chartFilterKeys } from '../components/chart-builder'
import { METRICS, aggregate, aggregateSeries, isInventoryMetric } from '../domain/analytics'
import { chartNameError, duplicateChart, fixChart, metricNote, newChart, previewSubtitle, stripEmpty } from '../domain/chartConfig'
import { nowIso, uid } from '../domain/labels'
import { exportFilteredXlsx } from '../services/exporter'

/** En modo API las gráficas se guardan en el servidor; en local, en el almacén del prototipo. */
export function MyChartsPage() {
  return USE_API ? <MyChartsFromApi /> : <MyChartsLocal />
}

export function ChartBuilder({ id }: { id?: string }) {
  return USE_API ? <ChartBuilderFromApi id={id} /> : <ChartBuilderLocal id={id} />
}

function MyChartsLocal() {
  const { s, act, toast } = useApp()
  const [del, setDel] = useState<ChartConfig | null>(null)
  const dup = (c: ChartConfig) => {
    act.saveChart(duplicateChart(c, uid('CH'), nowIso()))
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
            <ChartTile key={c.id} c={c} onDuplicate={() => dup(c)} onDelete={() => setDel(c)} />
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

function ChartBuilderLocal({ id }: { id?: string }) {
  const { s, act, toast } = useApp()
  const existing = s.charts.find((c) => c.id === id)
  const [c, setC] = useState<ChartConfig>(() => existing ?? newChart(uid('CH'), nowIso()))
  const [saved, setSaved] = useState(!!existing)
  const set = (p: Partial<ChartConfig>) => {
    setC((x) => fixChart({ ...x, ...p }))
    setSaved(false)
  }
  const data = useMemo(() => aggregate(s, c.metric, c.dimension, stripEmpty(c.filters), c.granularity), [s, c])
  const series = useMemo(() => (c.series ? aggregateSeries(s, c.metric, c.dimension, c.series, stripEmpty(c.filters), c.granularity) : null), [s, c])
  const metricInfo = METRICS.find((m) => m.id === c.metric)!
  const note = metricNote(c.metric)
  const nameErr = chartNameError(c.name)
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
            <MetricPicker value={c.metric} onChange={(m) => set({ metric: m })} />
          </Card>
          <Card title="3 · Agrupar por">
            <GroupingPicker c={c} set={set} />
          </Card>
          <Card title="4 · Tipo de gráfica">
            <TypePicker c={c} set={set} />
          </Card>
          <Card title="5 · Filtros">
            <FilterBar s={s} value={c.filters} onChange={(f: Filters) => set({ filters: f })} keys={chartFilterKeys(c.metric)} />
          </Card>
        </div>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <ChartCard title={c.name || 'Sin nombre'} exportName={c.name} subtitle={previewSubtitle(c)} icon={TYPE_ICON[c.type]}>
            <ConfiguredChart c={c} height={380} />
          </ChartCard>
          {note && (
            <div className="mt-3">
              <Alert tone="info">{note}</Alert>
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
