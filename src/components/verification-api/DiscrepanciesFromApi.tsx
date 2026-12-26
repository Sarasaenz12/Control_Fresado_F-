// ===== Discrepancias de todas las órdenes, desde el servidor =====
// Procedimientos con piezas válidas de menos o de más. Se corrigen solas al verificar lo que faltaba (o revertir lo que
// sobraba) desde la ficha de la orden: por eso cada fila lleva a ella. Las corregidas quedan en «Resueltas».
import { useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2 } from 'lucide-react'
import { go } from '../../store/store'
import { DataTable, Kpi, SearchInput, Segmented, cx } from '../ui'
import { QueryState } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { AREA_LABEL } from '../../domain/orderListApi'
import { differenceText } from '../../domain/verificationApi'
import { discrepancyKpis, filterDiscrepancies, type DiscrepancyFilter } from '../../domain/verificationOverview'
import { useDiscrepanciesQuery, useResolvedDiscrepanciesQuery, type DiscrepancyApi, type ResolvedDiscrepancyApi } from '../../services/queries/verification'

/** Rojo si falta, naranja si sobra; gris si ya se resolvió. */
const DIFF_CLASS = (d: Row) => cx('font-semibold', d.resolvedAt ? 'text-ink-3' : d.difference < 0 ? 'text-bad' : 'text-warn')
const open = (d: DiscrepancyApi) => go(`/ordenes/${d.orderId}?tab=discrepancias`)

type Row = DiscrepancyApi & Partial<Pick<ResolvedDiscrepancyApi, 'resolvedAt'>>
/** Una misma pieza puede corregirse más de una vez: la fecha la distingue. */
const rowKey = (d: Row) => d.procedureId + (d.resolvedAt ?? '')
const when = (iso: string | null | undefined) => (iso ? fdatetime(iso) : '—')

export function DiscrepanciesFromApi() {
  const pending = useDiscrepanciesQuery()
  const solved = useResolvedDiscrepanciesQuery()
  const [resolved, setResolved] = useState(false)
  const query: UseQueryResult<Row[]> = resolved ? solved : pending
  const [f, setF] = useState<DiscrepancyFilter>({ kind: '', q: '' })
  const k = discrepancyKpis(pending.data ?? [])
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Abiertas" value={pending.data ? k.total : '—'} icon={AlertTriangle} tone="bad" onClick={() => setResolved(false)} active={!resolved} />
        <Kpi label="Piezas que faltan" value={pending.data ? k.missing : '—'} icon={ArrowDown} tone="bad" />
        <Kpi label="Piezas que sobran" value={pending.data ? k.extra : '—'} icon={ArrowUp} tone="warn" />
        <Kpi label="Resueltas" value={solved.data?.length ?? '—'} icon={CheckCircle2} tone="ok" onClick={() => setResolved(true)} active={resolved} />
      </div>
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="N.º de orden o cliente…" className="flex-1" />
          <Segmented
            value={resolved ? 'resolved' : 'open'}
            onChange={(v) => setResolved(v === 'resolved')}
            options={[
              { value: 'open', label: 'Abiertas' },
              { value: 'resolved', label: 'Resueltas' },
            ]}
          />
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
          emptyTitle={query.data?.length ? 'Ninguna discrepancia coincide' : resolved ? 'Aún no hay discrepancias resueltas' : 'Sin discrepancias'}
          emptyBody={
            query.data?.length
              ? 'Prueba con otro número, cliente o filtro.'
              : resolved
                ? 'Aquí quedan las que se corrigen.'
                : 'Todo lo verificado coincide con lo pedido.'
          }
        >
          {(items) => (
            <DataTable
              rows={filterDiscrepancies(items, f)}
              rowKey={rowKey}
              onRow={open}
              columns={[
                { key: 'n', label: 'Orden', render: (d) => <span className="font-bold text-brand">{d.orderNumber}</span> },
                { key: 'c', label: 'Cliente', render: (d) => d.client },
                { key: 'a', label: 'Área', render: (d) => AREA_LABEL[d.area] },
                { key: 'w', label: 'Trabajo', render: (d) => <b>{d.workType}</b> },
                { key: 'r', label: 'Pedidas', align: 'right', render: (d) => d.requested },
                { key: 'v', label: 'Válidas', align: 'right', render: (d) => d.valid },
                { key: 'd', label: 'Diferencia', render: (d) => <span className={DIFF_CLASS(d)}>{differenceText(d.difference)}</span> },
                { key: 't', label: 'Detectada', render: (d) => <span className="text-ink-2">{when(d.detectedAt)}</span> },
                ...(resolved ? [{ key: 's', label: 'Resuelta', render: (d: Row) => <span className="text-ink-2">{when(d.resolvedAt)}</span> }] : []),
              ]}
              mobileCard={(d) => (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand">{d.orderNumber}</span>
                    <span className={DIFF_CLASS(d)}>{differenceText(d.difference)}</span>
                  </div>
                  <p className="font-medium">{d.client}</p>
                  <p className="text-xs text-ink-3">
                    {d.workType} · {d.valid} de {d.requested} válidas · {d.resolvedAt ? `resuelta ${when(d.resolvedAt)}` : `detectada ${when(d.detectedAt)}`}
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
