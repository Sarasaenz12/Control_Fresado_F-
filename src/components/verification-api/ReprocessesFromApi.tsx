// ===== Reprocesos de todas las órdenes, desde el servidor =====
// Piezas que se volvieron a fresar: suman a las físicas, nunca a las válidas. Se registran y revierten desde la ficha de
// la orden; aquí se consultan, y cada fila lleva a ella.
import { useState } from 'react'
import { RotateCcw, Undo2, Layers } from 'lucide-react'
import { go } from '../../store/store'
import { Badge, DataTable, Kpi, SearchInput, Segmented } from '../ui'
import { QueryState } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { discTag } from '../../domain/verificationApi'
import { filterReprocesses, reprocessKpis, type ReprocessFilter } from '../../domain/verificationOverview'
import { useDiscsQuery } from '../../services/queries/discs'
import { useAllReprocessesQuery, type ReprocessListItemApi } from '../../services/queries/verification'

const open = (r: ReprocessListItemApi) => go('/ordenes/' + r.orderId)
const State = ({ r }: { r: ReprocessListItemApi }) => (r.revertedAt ? <Badge tone="mute">Revertido</Badge> : <Badge tone="warn">Vigente</Badge>)

export function ReprocessesFromApi() {
  const query = useAllReprocessesQuery()
  const discs = useDiscsQuery({})
  const byId = new Map((discs.data ?? []).map((d) => [d.id, d]))
  const [f, setF] = useState<ReprocessFilter>({ state: 'active', q: '' })
  const k = reprocessKpis(query.data ?? [])
  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Kpi label="Vigentes" value={query.data ? k.active : '—'} icon={RotateCcw} tone="warn" />
        <Kpi label="Piezas rehechas" value={query.data ? k.pieces : '—'} icon={Layers} />
        <Kpi label="Revertidos" value={query.data ? k.reverted : '—'} icon={Undo2} tone="mute" />
      </div>
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="N.º de orden, cliente o motivo…" className="flex-1" />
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
          isEmpty={(items) => !filterReprocesses(items, f).length}
          loadingLabel="Cargando reprocesos…"
          emptyTitle={query.data?.length ? 'Ningún reproceso coincide' : 'Sin reprocesos'}
          emptyBody={query.data?.length ? 'Prueba con otra búsqueda o filtro.' : 'Se registran desde la verificación de cada orden.'}
        >
          {(items) => (
            <DataTable
              rows={filterReprocesses(items, f)}
              rowKey={(r) => r.id}
              onRow={open}
              columns={[
                { key: 'f', label: 'Fecha', render: (r) => <span className="text-ink-2">{fdatetime(r.createdAt)}</span> },
                { key: 'n', label: 'Orden', render: (r) => <span className="font-bold text-brand">{r.orderNumber}</span> },
                { key: 'c', label: 'Cliente', render: (r) => r.client },
                { key: 'w', label: 'Trabajo', render: (r) => <b>{r.workType}</b> },
                { key: 'd', label: 'Disco', render: (r) => discTag(byId.get(r.discId)) },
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
                    {r.workType} · {r.pieces} pieza(s) con {discTag(byId.get(r.discId))} · {fdatetime(r.createdAt)}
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
