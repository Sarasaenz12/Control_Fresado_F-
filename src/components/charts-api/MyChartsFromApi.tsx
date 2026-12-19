// ===== Mis gráficas, guardadas en el servidor =====
import type React from 'react'
import { useState } from 'react'
import { BarChart3, PencilLine, PieChart, Plus, Trash2 } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Button, ConfirmDialog, Empty, PageHeader, Tabs } from '../ui'
import { ChartCard } from '../charts'
import { QueryState, errorMessage } from '../QueryState'
import { TYPE_ICON } from '../chart-builder'
import type { ChartType } from '../../models/types'
import { today } from '../../domain/labels'
import { homePeriod, type HomePeriodId } from '../../domain/homeApi'
import { chartSubtitle } from '../../domain/chartsApi'
import { useChartsQuery, useDeleteChart, type ChartApi } from '../../services/queries/charts'
import { ChartData, PeriodSelect } from './ChartData'

const newChart = () => go('/graficas/nueva')

export function MyChartsFromApi() {
  const { toast } = useApp()
  const charts = useChartsQuery()
  const remove = useDeleteChart()
  const [period, setPeriod] = useState<HomePeriodId>('anio')
  const [del, setDel] = useState<ChartApi | null>(null)
  const range = homePeriod(period, today())

  const confirmDelete = () =>
    remove.mutate(del!.id, {
      onSuccess: () => toast({ tone: 'ok', title: 'Gráfica eliminada' }),
      onError: (e) => toast({ tone: 'bad', title: 'No se pudo eliminar', body: errorMessage(e) }),
    })

  return (
    <div className="anim-in">
      <PageHeader
        title="Mis gráficas"
        subtitle="Gráficas que armas tú, con las cifras del servidor."
        actions={
          <>
            <PeriodSelect value={period} onChange={setPeriod} />
            <Button variant="primary" icon={Plus} onClick={newChart}>
              Nueva gráfica
            </Button>
          </>
        }
      />
      <div className="mb-4">
        <Tabs
          value="mis"
          onChange={(v) => v === 'pre' && go('/reportes')}
          tabs={[
            { value: 'pre', label: 'Reportes', icon: BarChart3 },
            { value: 'mis', label: 'Mis gráficas', icon: PieChart, count: charts.data?.length },
          ]}
        />
      </div>
      <QueryState query={charts} loadingLabel="Cargando tus gráficas…" isEmpty={() => false}>
        {(list) =>
          list.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((c) => (
                <ChartCard
                  key={c.id}
                  title={c.name}
                  subtitle={chartSubtitle(c)}
                  icon={TYPE_ICON[c.chartType.toLowerCase() as ChartType]}
                  action={
                    <div className="flex">
                      <IconButton label={`Editar ${c.name}`} icon={PencilLine} onClick={() => go('/graficas/' + c.id)} />
                      <IconButton label={`Eliminar ${c.name}`} icon={Trash2} onClick={() => setDel(c)} />
                    </div>
                  }
                >
                  <ChartData chart={c} range={range} />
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
                  <Button variant="primary" icon={Plus} onClick={newChart}>
                    Nueva gráfica
                  </Button>
                }
              />
            </div>
          )
        }
      </QueryState>
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Eliminar gráfica"
        confirmLabel="Eliminar"
        body={<>¿Eliminar «{del?.name}»? Solo se elimina la gráfica; los datos no se modifican.</>}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

function IconButton({ label, icon: Icon, onClick }: { label: string; icon: React.ElementType; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-lg p-2 text-ink-3 hover:bg-canvas hover:text-ink" aria-label={label} title={label}>
      <Icon className="h-4 w-4" />
    </button>
  )
}
