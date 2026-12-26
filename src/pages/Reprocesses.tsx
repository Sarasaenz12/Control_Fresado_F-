import { NewReprocessModal, ReprocessesFromApi } from '../components/verification-api'
import { USE_API } from '../services/dataSource'
import { useMemo, useState } from 'react'
import { BarChart3, Layers, Percent, Plus, RotateCcw } from 'lucide-react'
import type { Dimension, Filters, Reprocess } from '../models/types'
import { useApp } from '../store/store'
import { Button, ConfirmDialog, Kpi, PageHeader, Segmented, Select } from '../components/ui'
import { ChartCard, SimpleChart } from '../components/charts'
import { ReprocessModal } from '../components/editors'
import { ReprocessFilters, ReprocessTable, type AuthFilter } from '../components/reprocesses'
import { aggregate, total } from '../domain/analytics'
import { filterReprocesses, reprocessStats } from '../domain/reprocessView'

/** En modo API la bandeja sale del servidor; en local, del almacén del prototipo. */
export function ReprocessesPage() {
  return USE_API ? <ReprocessesApiPage /> : <ReprocessesLocalPage />
}

function ReprocessesApiPage() {
  const [adding, setAdding] = useState(false)
  return (
    <div className="anim-in">
      <PageHeader
        title="Reprocesos"
        subtitle="Piezas que se volvieron a fresar, vinculadas a su orden y a su fresado original."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
            Registrar reproceso
          </Button>
        }
      />
      <ReprocessesFromApi />
      {adding && <NewReprocessModal onClose={() => setAdding(false)} />}
    </div>
  )
}

function ReprocessesLocalPage() {
  const { s, act, toast } = useApp()
  const [f, setF] = useState<Filters>({})
  const [dim, setDim] = useState<Dimension>('motivo')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Reprocess | undefined>()
  const [voiding, setVoiding] = useState<Reprocess | null>(null)
  const [auth, setAuth] = useState<AuthFilter>('')
  const DIMS: { value: Dimension; label: string }[] = [
    { value: 'motivo', label: 'Motivo' },
    { value: 'procedimiento', label: 'Procedimiento' },
    { value: 'material', label: 'Material' },
    { value: 'disco', label: 'Disco' },
    { value: 'fecha', label: 'Periodo' },
  ]
  const list = useMemo(() => filterReprocesses(s, f, auth), [s, f, auth])
  const k = reprocessStats(list, total(s, 'physical', f))
  return (
    <div className="anim-in">
      <PageHeader
        title="Reprocesos"
        subtitle="Trabajos que debieron fresarse nuevamente, vinculados a su orden y procedimiento original."
        actions={
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => {
              setEdit(undefined)
              setOpen(true)
            }}
          >
            Registrar reproceso
          </Button>
        }
      />
      <ReprocessFilters f={f} setF={setF} auth={auth} setAuth={setAuth} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Reprocesos" value={k.count} icon={RotateCcw} tone="warn" />
        <Kpi label="Unidades reprocesadas" value={k.units} icon={Layers} hint="Fresados físicos adicionales" />
        <Kpi label="Tasa de reproceso" value={k.rate} icon={Percent} hint="Sobre unidades físicas" />
        <Kpi label="Pendientes de verificar" value={k.pending} icon={RotateCcw} tone="info" />
      </div>
      <ChartCard
        title="Estadísticas de reprocesos"
        icon={BarChart3}
        className="mb-4"
        action={
          <div className="hidden sm:block">
            <Segmented size="sm" value={dim} onChange={setDim} options={DIMS} />
          </div>
        }
      >
        <label className="mb-3 block sm:hidden">
          <span className="label">Agrupar por</span>
          <Select value={dim} onChange={(v) => setDim(v as Dimension)} options={DIMS} />
        </label>
        <SimpleChart
          data={aggregate(s, 'reprocesses', dim, f, 'mes')}
          type={dim === 'fecha' ? 'line' : 'hbar'}
          valueName="Reprocesos"
          height={220}
          color="#AA7838"
        />
      </ChartCard>
      <div className="card">
        <ReprocessTable
          list={list}
          onEdit={(r) => {
            setEdit(r)
            setOpen(true)
          }}
          onVoid={setVoiding}
        />
      </div>
      <ReprocessModal open={open} onClose={() => setOpen(false)} edit={edit} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        danger
        requireReason
        title="Anular reproceso"
        confirmLabel="Anular"
        body="El reproceso se marcará como anulado (eliminación lógica) y dejará de contar en las estadísticas."
        onConfirm={(r) => {
          act.voidReprocess(voiding!.id, r)
          toast({ tone: 'ok', title: 'Reproceso anulado' })
        }}
      />
    </div>
  )
}
