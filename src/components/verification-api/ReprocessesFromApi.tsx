// ===== Reprocesos de todas las órdenes, desde el servidor =====
// Piezas que se volvieron a fresar: suman a las físicas, nunca a las válidas. Se revierten desde la ficha de la orden, a la
// que lleva cada fila.
import { useState } from 'react'
import { ArrowRight, BarChart3, Layers, RotateCcw, Undo2 } from 'lucide-react'
import { go } from '../../store/store'
import { Badge, DataTable, Kpi, SearchInput, Segmented, Select } from '../ui'
import { QueryState } from '../QueryState'
import { ChartCard, SimpleChart } from '../charts'
import { HOME_PERIODS, homePeriod, type HomePeriodId } from '../../domain/homeApi'
import { fdatetime, today } from '../../domain/labels'
import { discTag } from '../../domain/verificationApi'
import {
  REPROCESS_GROUPS,
  filterReprocesses,
  reprocessGroups,
  reprocessKpis,
  reprocessesSince,
  type ReprocessFilter,
  type ReprocessGroup,
} from '../../domain/verificationOverview'
import { useDiscsQuery } from '../../services/queries/discs'
import { useAllReprocessesQuery, type ReprocessListItemApi } from '../../services/queries/verification'

const open = (r: ReprocessListItemApi) => go(`/ordenes/${r.orderId}?tab=reprocesos`)
const State = ({ r }: { r: ReprocessListItemApi }) => (r.revertedAt ? <Badge tone="mute">Revertido</Badge> : <Badge tone="warn">Vigente</Badge>)

/** Del disco con que se fresó primero al que se usó para repetirlo. */
const Discs = ({ r, tag }: { r: ReprocessListItemApi; tag: (id: string) => string }) => (
  <span className="inline-flex items-center gap-1">
    {r.originalDiscId && (
      <>
        <span className="text-ink-3">{tag(r.originalDiscId)}</span>
        <ArrowRight aria-label="repetido con" className="h-3 w-3 text-ink-3" />
      </>
    )}
    <span>{tag(r.discId)}</span>
  </span>
)

export function ReprocessesFromApi() {
  const query = useAllReprocessesQuery()
  const discs = useDiscsQuery({})
  const byId = new Map((discs.data ?? []).map((d) => [d.id, d]))
  const [f, setF] = useState<ReprocessFilter>({ state: 'active', q: '' })
  const [period, setPeriod] = useState<HomePeriodId | ''>('')
  const [group, setGroup] = useState<ReprocessGroup>('reason')
  const from = period ? homePeriod(period, today()).from : ''
  const inPeriod = reprocessesSince(query.data ?? [], from)
  const visible = filterReprocesses(inPeriod, f)
  const k = reprocessKpis(inPeriod)
  const tag = (id: string) => discTag(byId.get(id))
  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Kpi label="Vigentes" value={query.data ? k.active : '—'} icon={RotateCcw} tone="warn" />
        <Kpi label="Piezas rehechas" value={query.data ? k.pieces : '—'} icon={Layers} />
        <Kpi label="Revertidos" value={query.data ? k.reverted : '—'} icon={Undo2} tone="mute" />
      </div>
      {k.active > 0 && (
        <ChartCard
          title="Piezas rehechas"
          subtitle="Según el periodo elegido, sin los revertidos."
          icon={BarChart3}
          className="mb-4"
          action={<Select aria-label="Agrupar por" value={group} onChange={(v) => setGroup(v as ReprocessGroup)} options={[...REPROCESS_GROUPS]} />}
        >
          <SimpleChart data={reprocessGroups(inPeriod, group, tag)} type={group === 'month' ? 'bar' : 'hbar'} valueName="Piezas" height={220} />
        </ChartCard>
      )}
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="N.º de orden, cliente o motivo…" className="flex-1" />
          <Select
            aria-label="Periodo"
            value={period}
            onChange={(v) => setPeriod(v as HomePeriodId | '')}
            placeholder="Todo el historial"
            options={HOME_PERIODS.map((p) => ({ value: p.id, label: p.label }))}
            className="sm:w-44"
          />
          <Segmented
            value={f.state}
            onChange={(state) => setF({ ...f, state })}
            options={[
              { value: 'active', label: 'Vigentes' },
              { value: 'reverted', label: 'Revertidos' },
              { value: 'all', label: 'Todos' },
            ]}
          />
        </div>
        <QueryState
          query={query}
          isEmpty={() => !visible.length}
          loadingLabel="Cargando reprocesos…"
          emptyTitle={query.data?.length ? 'Ningún reproceso coincide' : 'Sin reprocesos'}
          emptyBody={query.data?.length ? 'Prueba con otra búsqueda o filtro.' : 'Se registran con «Registrar reproceso», aquí o en cada orden.'}
        >
          {() => (
            <DataTable
              rows={visible}
              rowKey={(r) => r.id}
              onRow={open}
              columns={[
                { key: 'f', label: 'Fecha', render: (r) => <span className="text-ink-2">{fdatetime(r.createdAt)}</span> },
                { key: 'n', label: 'Orden', render: (r) => <span className="font-bold text-brand">{r.orderNumber}</span> },
                { key: 'c', label: 'Cliente', render: (r) => r.client },
                { key: 'w', label: 'Trabajo', render: (r) => <b>{r.workType}</b> },
                { key: 'd', label: 'Disco', render: (r) => <Discs r={r} tag={tag} /> },
                { key: 'p', label: 'Piezas', align: 'right', render: (r) => r.pieces },
                { key: 'm', label: 'Motivo', render: (r) => (r.revertedAt ? `${r.reason} (revertido: ${r.revertReason})` : r.reason) },
                { key: 's', label: 'Estado', render: (r) => <State r={r} /> },
              ]}
              mobileCard={(r) => (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand">{r.orderNumber}</span>
                    <State r={r} />
                  </div>
                  <p className="font-medium">{r.reason}</p>
                  <p className="text-xs text-ink-3">
                    {r.workType} · {r.pieces} pieza(s) con <Discs r={r} tag={tag} /> · {fdatetime(r.createdAt)}
                  </p>
                </div>
              )}
            />
          )}
        </QueryState>
      </div>
    </>
  )
}
