// ===== Constructor de una gráfica guardada en el servidor =====
// Nombre, métrica, agrupación y tipo; la vista previa usa las mismas cifras que verá en «Mis gráficas».
import { useState } from 'react'
import { ArrowLeft, Check, PieChart, Save } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Button, Card, Empty, Field, PageHeader, cx } from '../ui'
import { ChartCard } from '../charts'
import { QueryState, errorMessage } from '../QueryState'
import { TYPE_ICON } from '../chart-builder'
import type { ChartType } from '../../models/types'
import { CHART_TYPES } from '../../domain/analytics'
import { chartNameError } from '../../domain/chartConfig'
import { today } from '../../domain/labels'
import { homePeriod, type HomePeriodId } from '../../domain/homeApi'
import { CHART_DIMENSIONS_API, CHART_METRICS_API, chartSubtitle, fixDimension, type ChartTypeApi } from '../../domain/chartsApi'
import { useChartsQuery, useSaveChart, type ChartDraftApi } from '../../services/queries/charts'
import { ChartData, PeriodSelect } from './ChartData'

const NEW_CHART: ChartDraftApi = { name: 'Nueva gráfica', metric: 'VALID_PIECES', dimension: 'MONTH', chartType: 'BAR' }

/** Con `id`, edita esa gráfica (cuando llega la lista); sin él, arma una nueva. */
export function ChartBuilderFromApi({ id }: { id?: string }) {
  const charts = useChartsQuery()
  if (!id) return <Builder />
  return (
    <QueryState query={charts} loadingLabel="Cargando la gráfica…" isEmpty={() => false}>
      {(list) => {
        const chart = list.find((c) => c.id === id)
        return chart ? (
          <Builder key={chart.id} id={chart.id} initial={chart} />
        ) : (
          <div className="card">
            <Empty
              icon={PieChart}
              title="La gráfica no existe"
              body="Puede que la hayas eliminado."
              action={<Button onClick={back}>Volver a Mis gráficas</Button>}
            />
          </div>
        )
      }}
    </QueryState>
  )
}

const back = () => go('/graficas')

function Builder({ id, initial = NEW_CHART }: { id?: string; initial?: ChartDraftApi }) {
  const { toast } = useApp()
  const save = useSaveChart()
  const [c, setC] = useState<ChartDraftApi>({ name: initial.name, metric: initial.metric, dimension: initial.dimension, chartType: initial.chartType })
  const [saved, setSaved] = useState(!!id)
  const [period, setPeriod] = useState<HomePeriodId>('anio')
  const nameErr = chartNameError(c.name)
  const set = (p: Partial<ChartDraftApi>) => {
    setC((x) => {
      const next = { ...x, ...p }
      return { ...next, dimension: fixDimension(next.metric, next.dimension) }
    })
    setSaved(false)
  }

  const submit = () =>
    save.mutate(
      { ...c, name: c.name.trim(), id },
      {
        onSuccess: (chart) => {
          setSaved(true)
          toast({ tone: 'ok', title: 'Gráfica guardada', body: 'Ya aparece en Mis gráficas.' })
          if (!id) go('/graficas/' + chart.id)
        },
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo guardar', body: errorMessage(e) }),
      },
    )

  return (
    <div className="anim-in">
      <button onClick={back} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Mis gráficas
      </button>
      <PageHeader
        title={id ? 'Editar gráfica' : 'Nueva gráfica'}
        subtitle="Configúrala y mira la vista previa."
        actions={
          <Button variant="primary" icon={saved ? Check : Save} disabled={!!nameErr || saved} loading={save.isPending} onClick={submit}>
            {saved ? 'Guardada' : 'Guardar'}
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[400px_1fr]">
        <div className="space-y-4">
          <Card title="1 · Nombre">
            <Field label="Nombre de la gráfica" error={nameErr}>
              <input className="input" value={c.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
            </Field>
          </Card>
          <Card title="2 · Métrica">
            <Choices value={c.metric} options={CHART_METRICS_API} onChange={(metric) => set({ metric })} />
          </Card>
          <Card title="3 · Agrupar por">
            <Choices value={c.dimension} options={CHART_DIMENSIONS_API[c.metric]} onChange={(dimension) => set({ dimension })} />
          </Card>
          <Card title="4 · Tipo de gráfica">
            <div className="grid grid-cols-4 gap-1.5">
              {CHART_TYPES.map((t) => {
                const I = TYPE_ICON[t.id]
                return (
                  <button
                    key={t.id}
                    onClick={() => set({ chartType: t.id.toUpperCase() as ChartTypeApi })}
                    aria-pressed={c.chartType.toLowerCase() === t.id}
                    className={cx(
                      'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[10px] font-medium transition',
                      c.chartType.toLowerCase() === t.id ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2 hover:border-brand/40',
                    )}
                  >
                    <I className="h-5 w-5" />
                    {t.label}
                  </button>
                )
              })}
            </div>
          </Card>
        </div>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <ChartCard
            title={c.name || 'Sin nombre'}
            subtitle={chartSubtitle(c)}
            icon={TYPE_ICON[c.chartType.toLowerCase() as ChartType]}
            action={c.metric === 'VALID_PIECES' && <PeriodSelect value={period} onChange={setPeriod} />}
          >
            <ChartData chart={c} range={homePeriod(period, today())} height={380} />
          </ChartCard>
        </div>
      </div>
    </div>
  )
}

function Choices<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={o.id === value}
          className={cx(
            'rounded-xl border px-3 py-1.5 text-sm',
            o.id === value ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line text-ink-2 hover:border-brand/40',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
