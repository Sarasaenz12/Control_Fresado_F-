// ===== Discrepancias de todas las órdenes, desde el servidor =====
// Procedimientos con piezas válidas de menos o de más. Se corrigen solas al verificar lo que faltaba (o revertir lo que
// sobraba) desde la ficha de la orden: por eso cada fila lleva a ella.
import { useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp } from 'lucide-react'
import { go } from '../../store/store'
import { DataTable, Kpi, SearchInput, Segmented } from '../ui'
import { QueryState } from '../QueryState'
import { AREA_LABEL } from '../../domain/orderListApi'
import { differenceText } from '../../domain/verificationApi'
import { discrepancyKpis, filterDiscrepancies, type DiscrepancyFilter } from '../../domain/verificationOverview'
import { useDiscrepanciesQuery, type DiscrepancyApi } from '../../services/queries/verification'

const DIFF_CLASS = (d: DiscrepancyApi) => (d.difference < 0 ? 'font-semibold text-bad' : 'font-semibold text-warn')
const open = (d: DiscrepancyApi) => go('/ordenes/' + d.orderId)

export function DiscrepanciesFromApi() {
  const query = useDiscrepanciesQuery()
  const [f, setF] = useState<DiscrepancyFilter>({ kind: '', q: '' })
  const k = discrepancyKpis(query.data ?? [])
  return (
    <>
      {/* En celular, tres columnas cortaban «Discrepancias»: el total ocupa la fila y faltan/sobran van lado a lado. */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 grid sm:col-span-1">
          <Kpi label="Discrepancias" value={query.data ? k.total : '—'} icon={AlertTriangle} tone="bad" />
        </div>
        <Kpi label="Piezas que faltan" value={query.data ? k.missing : '—'} icon={ArrowDown} tone="bad" />
        <Kpi label="Piezas que sobran" value={query.data ? k.extra : '—'} icon={ArrowUp} tone="warn" />
      </div>
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="N.º de orden o cliente…" className="flex-1" />
          <Segmented
            value={f.kind}
            onChange={(kind) => setF({ ...f, kind })}
            options={[
              { value: '', label: 'Todas' },
              { value: 'SHORTAGE', label: 'Faltan' },
              { value: 'EXCESS', label: 'Sobran' },
            ]}
          />
        </div>
        <QueryState
          query={query}
          isEmpty={(items) => !filterDiscrepancies(items, f).length}
          loadingLabel="Cargando discrepancias…"
          emptyTitle={query.data?.length ? 'Ninguna discrepancia coincide' : 'Sin discrepancias'}
          emptyBody={query.data?.length ? 'Prueba con otro número, cliente o filtro.' : 'Todo lo verificado coincide con lo pedido.'}
        >
          {(items) => (
            <DataTable
              rows={filterDiscrepancies(items, f)}
              rowKey={(d) => d.procedureId}
              onRow={open}
              columns={[
                { key: 'n', label: 'Orden', render: (d) => <span className="font-bold text-brand">{d.orderNumber}</span> },
                { key: 'c', label: 'Cliente', render: (d) => d.client },
                { key: 'a', label: 'Área', render: (d) => AREA_LABEL[d.area] },
                { key: 'w', label: 'Trabajo', render: (d) => <b>{d.workType}</b> },
                { key: 'r', label: 'Pedidas', align: 'right', render: (d) => d.requested },
                { key: 'v', label: 'Válidas', align: 'right', render: (d) => d.valid },
                { key: 'd', label: 'Diferencia', render: (d) => <span className={DIFF_CLASS(d)}>{differenceText(d.difference)}</span> },
              ]}
              mobileCard={(d) => (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand">{d.orderNumber}</span>
                    <span className={DIFF_CLASS(d)}>{differenceText(d.difference)}</span>
                  </div>
                  <p className="font-medium">{d.client}</p>
                  <p className="text-xs text-ink-3">
                    {d.workType} · {d.valid} de {d.requested} válidas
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
