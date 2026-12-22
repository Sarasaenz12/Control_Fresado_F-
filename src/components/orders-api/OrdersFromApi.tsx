// ===== Lista de órdenes leída del servidor =====
// Muestra lo que el servidor sabe de cada orden: número, cliente, área, prioridad, recepción, fecha comprometida,
// piezas que cuentan, cotización pendiente y pago. El avance de fresado llega con la verificación.
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge, Button, DataTable, SearchInput, Select, cx } from '../ui'
import { QueryState } from '../QueryState'
import { go } from '../../store/store'
import { fdate, today } from '../../domain/labels'
import {
  AREA_LABEL,
  dueTone,
  EMPTY_ORDER_QUERY,
  ORDER_SORT_OPTIONS,
  orderListParams,
  pageInfo,
  PAYMENT_LABEL,
  PRIORITY_LABEL,
  type OrderListQuery,
} from '../../domain/orderListApi'
import { useOrdersQuery, type OpenStageApi, type OrderApi } from '../../services/queries/orders'

const DUE_CLASS = { bad: 'font-semibold text-bad', warn: 'font-semibold text-warn', none: 'text-ink-2' } as const
const PAY_TONE = { PENDING: 'mute', PARTIAL: 'warn', PAID: 'ok' } as const

const Pay = ({ o }: { o: OrderApi }) =>
  o.paymentStatus ? <Badge tone={PAY_TONE[o.paymentStatus]}>{PAYMENT_LABEL[o.paymentStatus]}</Badge> : <span className="text-ink-3">—</span>
/** Avisos de la orden: cancelada, información pendiente y cotización pendiente. */
const Notices = ({ o }: { o: OrderApi }) => (
  <>
    {o.cancellation && <Badge tone="bad">Cancelada</Badge>}
    {o.missingInfo && <Badge tone="warn">Falta información</Badge>}
    {o.pendingQuote && <Badge tone="warn">Cotización</Badge>}
  </>
)

const CLIENT_COLUMN = { key: 'c', label: 'Cliente', render: (o: OrderApi) => <span className="font-medium">{o.client}</span> }

const EMPTY_STAGE = {
  PENDING: { title: 'No hay órdenes pendientes', body: 'Las nuevas aparecen aquí hasta que se entregan todos sus trabajos.' },
  REVIEW: { title: 'Nada por revisar', body: 'Cuando se entrega una orden completa llega aquí, para asociarle el disco con que se fresó.' },
}

/** Lista con filtros: todas, las de una etapa (`stage`) o las de un cliente (`clientId`, en su ficha). */
export function OrdersFromApi({ clientId, stage }: { clientId?: string; stage?: OpenStageApi }) {
  const [q, setQ] = useState<OrderListQuery>(EMPTY_ORDER_QUERY)
  /** Cambiar un filtro vuelve a la primera página. */
  const set = (p: Partial<OrderListQuery>) => setQ((x) => ({ ...x, page: 0, ...p }))
  const query = useOrdersQuery(orderListParams(q, clientId), stage)
  const day = today()
  const filtered =
    q.text.trim() !== '' || q.area !== '' || q.priority !== '' || q.pendingQuote || q.from !== '' || q.to !== '' || q.sort !== EMPTY_ORDER_QUERY.sort

  const dateInput = (field: 'from' | 'to', label: string) => (
    <label className="flex flex-1 items-center gap-2 text-sm text-ink-2">
      {label}
      <input
        type="date"
        className="input"
        value={q[field]}
        min={field === 'to' ? q.from || undefined : undefined}
        max={field === 'from' ? q.to || undefined : undefined}
        onChange={(e) => set({ [field]: e.target.value })}
      />
    </label>
  )

  return (
    <div className="card">
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
        <SearchInput
          value={q.text}
          onChange={(text) => set({ text })}
          placeholder={clientId ? 'N.º de orden…' : 'N.º de orden o cliente…'}
          className="flex-1"
        />
        <Select
          aria-label="Área"
          value={q.area}
          onChange={(v) => set({ area: v as OrderListQuery['area'] })}
          placeholder="Todas las áreas"
          options={Object.entries(AREA_LABEL).map(([value, label]) => ({ value, label }))}
          className="sm:w-44"
        />
        <Select
          aria-label="Prioridad"
          value={q.priority}
          onChange={(v) => set({ priority: v as OrderListQuery['priority'] })}
          placeholder="Toda prioridad"
          options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))}
          className="sm:w-40"
        />
        <label className="flex items-center gap-2 text-sm touch:min-h-10">
          <input type="checkbox" checked={q.pendingQuote} onChange={(e) => set({ pendingQuote: e.target.checked })} className="check" />
          Con cotización pendiente
        </label>
        <Select
          aria-label="Orden"
          value={q.sort}
          onChange={(v) => set({ sort: v as OrderListQuery['sort'] })}
          options={ORDER_SORT_OPTIONS}
          className="sm:w-40"
        />
        <div className="flex gap-2">
          {dateInput('from', 'Desde')}
          {dateInput('to', 'Hasta')}
        </div>
        {filtered && (
          <Button variant="ghost" onClick={() => setQ(EMPTY_ORDER_QUERY)}>
            Limpiar
          </Button>
        )}
      </div>
      <QueryState
        query={query}
        isEmpty={(r) => !r.items.length}
        loadingLabel="Cargando órdenes…"
        emptyTitle={filtered ? 'Ninguna orden coincide' : stage ? EMPTY_STAGE[stage].title : 'Aún no hay órdenes'}
        emptyBody={
          filtered
            ? 'Prueba con otro número, cliente o filtro.'
            : stage
              ? EMPTY_STAGE[stage].body
              : clientId
                ? 'Las que se creen con este cliente, o se unan a él desde la orden, salen aquí.'
                : 'Sincroniza el Sheet o crea una orden a mano.'
        }
      >
        {(r) => {
          const p = pageInfo(r.total, q.page)
          return (
            <div className={cx(query.isFetching && 'opacity-60')}>
              <div className="flex items-center justify-between gap-2 px-4 py-2 text-xs text-ink-3">
                <span>
                  {p.first}–{p.last} de {r.total} órdenes
                </span>
                {p.pages > 1 && (
                  <span className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={ChevronLeft}
                      aria-label="Página anterior"
                      disabled={!p.hasPrev}
                      onClick={() => setQ((x) => ({ ...x, page: x.page - 1 }))}
                    />
                    Página {q.page + 1} de {p.pages}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={ChevronRight}
                      aria-label="Página siguiente"
                      disabled={!p.hasNext}
                      onClick={() => setQ((x) => ({ ...x, page: x.page + 1 }))}
                    />
                  </span>
                )}
              </div>
              <DataTable
                rows={r.items}
                rowKey={(o) => o.id}
                onRow={(o) => go('/ordenes/' + o.id)}
                columns={[
                  { key: 'n', label: 'Orden', render: (o) => <span className="font-bold text-brand">{o.number}</span> },
                  ...(clientId ? [] : [CLIENT_COLUMN]),
                  { key: 'a', label: 'Área', render: (o) => AREA_LABEL[o.area] },
                  { key: 'p', label: 'Prioridad', render: (o) => (o.priority === 'PRIME' ? <Badge tone="brand">Prime</Badge> : 'Normal') },
                  { key: 'r', label: 'Recibida', render: (o) => <span className="text-ink-2">{fdate(o.receivedAt)}</span> },
                  { key: 'd', label: 'Compromiso', render: (o) => <span className={DUE_CLASS[dueTone(o.dueDate, day)]}>{fdate(o.dueDate)}</span> },
                  { key: 'u', label: 'Piezas', align: 'right', render: (o) => <b>{o.countablePieces}</b> },
                  {
                    key: 'q',
                    label: 'Avisos',
                    render: (o) => (
                      <span className="flex flex-wrap gap-1">
                        <Notices o={o} />
                      </span>
                    ),
                  },
                  { key: 'pay', label: 'Pago', render: (o) => <Pay o={o} /> },
                ]}
                mobileCard={(o) => (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-brand">{o.number}</span>
                      <span className="flex gap-1">
                        {o.priority === 'PRIME' && <Badge tone="brand">Prime</Badge>}
                        <Notices o={o} />
                      </span>
                    </div>
                    {!clientId && <p className="font-medium">{o.client}</p>}
                    <p className="text-xs text-ink-3">
                      {AREA_LABEL[o.area]} · {o.countablePieces} pieza(s) · compromiso{' '}
                      <span className={DUE_CLASS[dueTone(o.dueDate, day)]}>{fdate(o.dueDate)}</span>
                    </p>
                  </div>
                )}
              />
            </div>
          )
        }}
      </QueryState>
    </div>
  )
}
