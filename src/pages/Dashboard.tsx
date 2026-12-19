import { HomeFromApi } from '../components/home-api'
import { USE_API } from '../services/dataSource'
import { useMemo, useState } from 'react'
import { AlertTriangle, Clock, Layers, PackagePlus, Plus, RefreshCw, TrendingUp } from 'lucide-react'
import type { Filters, Granularity } from '../models/types'
import { go, useApp } from '../store/store'
import { Button, Kpi, PageHeader, Segmented, Select } from '../components/ui'
import { PRESETS } from '../components/FilterBar'
import { ChartCard, SimpleChart } from '../components/charts'
import { PendingCard } from '../components/dashboard/PendingCard'
import { aggregate } from '../domain/analytics'
import { dashboardSummary, greeting, restockSummary } from '../domain/dashboard'
import { fdatetime, relTime } from '../domain/labels'
import { restockList } from '../domain/inventory'

/** Inicio: solo lo que hay que atender hoy. El análisis detallado está en Reportes. */
/** En modo API el Inicio sale del servidor; en local, del almacén del prototipo. */
export function Dashboard() {
  const { s } = useApp()
  return USE_API ? <HomeFromApi name={s.settings.profile.name} /> : <DashboardLocal />
}

function DashboardLocal() {
  const { s, act, syncing } = useApp()
  const [period, setPeriod] = useState('30')
  const [g, setG] = useState<Granularity>('semana')
  const f: Filters = useMemo(() => {
    const from = PRESETS.find((p) => p.id === period)?.from()
    return from ? { from } : {}
  }, [period])

  const k = useMemo(() => dashboardSummary(s, f), [s, f])
  const restock = restockList(s)
  const out = restock.filter((x) => x.state === 'agotado').length
  const rs = restockSummary(restock.length, out)

  return (
    <div className="anim-in">
      <PageHeader
        title={
          <>
            {greeting(new Date().getHours())}, {s.settings.profile.name.split(' ')[0]}
          </>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            Lo que necesita tu atención hoy{' '}
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs text-ink-2 shadow-card">
              <RefreshCw className="h-3 w-3" />
              Sincronizado {relTime(s.lastSync)} · {fdatetime(s.lastSync)}
            </span>
          </span>
        }
        actions={
          <>
            <Select aria-label="Periodo" value={period} onChange={setPeriod} options={PRESETS.map((p) => ({ value: p.id, label: p.label }))} className="w-44" />
            <Button icon={RefreshCw} loading={syncing} onClick={() => act.runSync(true)}>
              Sincronizar
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => go('/ordenes?nueva=1')}>
              Nueva orden
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Pendientes de verificar"
          value={k.pendiente}
          icon={Clock}
          tone="info"
          hint={k.parcial ? `+ ${k.parcial} parcialmente completas` : 'En el periodo'}
          onClick={() => go('/ordenes?estado=pendiente')}
        />
        <Kpi
          label="Con discrepancias"
          value={k.discrepancias}
          icon={AlertTriangle}
          tone={k.discrepancias ? 'bad' : undefined}
          hint="Órdenes del periodo"
          onClick={() => go('/ordenes?estado=discrepancias')}
        />
        <Kpi label="Unidades fresadas" value={k.physical} icon={Layers} hint="Físicas, incluye reprocesos" onClick={() => go('/reportes')} />
        <Kpi
          label="Referencias por reponer"
          value={restock.length}
          icon={PackagePlus}
          tone={rs.tone}
          hint={rs.hint}
          onClick={() => go('/inventario?estado=reponer')}
        />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <PendingCard s={s} orders={k.pending} restock={restock} />
        <ChartCard
          className="xl:col-span-2 xl:order-first"
          title="Evolución de fresados"
          icon={TrendingUp}
          subtitle="Unidades físicas por periodo"
          action={
            <Segmented
              size="sm"
              value={g}
              onChange={setG}
              options={[
                { value: 'dia', label: 'Día' },
                { value: 'semana', label: 'Semana' },
                { value: 'mes', label: 'Mes' },
              ]}
            />
          }
        >
          <SimpleChart data={aggregate(s, 'physical', 'fecha', f, g)} type="area" unit="u." valueName="Unidades" height={300} />
        </ChartCard>
      </div>
    </div>
  )
}
