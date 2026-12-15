import { useEffect, useMemo, useState } from 'react'
import { Plus, SlidersHorizontal, FileQuestion } from 'lucide-react'
import { go, useApp, useRoute } from '../store/store'
import { Badge, Button, DataTable, PageHeader, SearchInput, Select, Tabs, cx } from '../components/ui'
import { PayBadge, VerifBadge, clientName, patientName } from '../components/domain'
import { orderProgress, orderStatus } from '../domain/rules'
import { ORIGIN_LABEL, PAY_LABEL, VERIF_LABEL, fdate } from '../domain/labels'
import { EMPTY_FILTERS, activeFilterCount, filterOrders, type OrderFilters } from '../domain/orderFilters'
import { NewOrderModal } from '../components/orders/NewOrderModal'
import { OrderActions, OrderCard } from '../components/orders/OrderRows'

export function OrdersPage() {
  const { s } = useApp()
  const { query } = useRoute()
  const [f, setF] = useState<OrderFilters>({ ...EMPTY_FILTERS, status: query.estado ?? '', quote: query.cotizacion === '1' })
  const [showFilters, setShowFilters] = useState(!!query.estado || query.cotizacion === '1')
  const [newOpen, setNewOpen] = useState(query.nueva === '1')
  useEffect(() => {
    setF((x) => ({ ...x, status: query.estado ?? '', quote: query.cotizacion === '1' }))
    if (query.nueva === '1') setNewOpen(true)
  }, [query.estado, query.cotizacion, query.nueva])
  const set = (p: Partial<OrderFilters>) => setF((x) => ({ ...x, ...p }))
  const review = s.reviewDocs.filter((d) => d.status === 'pendiente').length

  const rows = useMemo(() => filterOrders(s, f), [s, f])
  const activeCount = activeFilterCount(f)

  return (
    <div className="anim-in">
      <PageHeader
        title="Órdenes"
        subtitle="Consulta, filtra y verifica las órdenes de trabajo del laboratorio."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setNewOpen(true)}>
            Nueva orden
          </Button>
        }
      />
      <div className="mb-4">
        <Tabs
          value="lista"
          onChange={(v) => v === 'revision' && go('/ordenes/revision')}
          tabs={[
            { value: 'lista', label: 'Todas las órdenes', count: s.orders.length },
            { value: 'revision', label: 'Revisión documental', count: review, icon: FileQuestion },
          ]}
        />
      </div>
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="N.º de orden, paciente, doctor o disco (ZR-00125)…" className="flex-1" />
          <div className="flex gap-2">
            <Button icon={SlidersHorizontal} onClick={() => setShowFilters(!showFilters)} className={cx(activeCount > 0 && 'border-brand text-brand')}>
              Filtros{activeCount > 0 && <span className="rounded-full bg-brand px-1.5 text-[10px] text-white">{activeCount}</span>}
            </Button>
            {(activeCount > 0 || f.q) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setF(EMPTY_FILTERS)
                  go('/ordenes')
                }}
              >
                Limpiar
              </Button>
            )}
          </div>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-b border-line bg-canvas/40 p-3 sm:grid-cols-4 sm:p-4 lg:grid-cols-8 anim-in">
            <label>
              <span className="label">Estado de verificación</span>
              <Select
                value={f.status}
                onChange={(v) => set({ status: v })}
                placeholder="Todos"
                options={Object.entries(VERIF_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Estado de pago</span>
              <Select
                value={f.payment}
                onChange={(v) => set({ payment: v })}
                placeholder="Todos"
                options={Object.entries(PAY_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Procedimiento</span>
              <Select
                value={f.procedure}
                onChange={(v) => set({ procedure: v })}
                placeholder="Todos"
                options={s.catalogs.procedures.map((p) => ({ value: p.id, label: p.name }))}
              />
            </label>
            <label>
              <span className="label">Área</span>
              <Select
                value={f.area}
                onChange={(v) => set({ area: v })}
                placeholder="Todas"
                options={s.catalogs.areas.map((p) => ({ value: p.id, label: p.name }))}
              />
            </label>
            <label>
              <span className="label">Origen</span>
              <Select
                value={f.origin}
                onChange={(v) => set({ origin: v })}
                placeholder="Todos"
                options={Object.entries(ORIGIN_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Desde</span>
              <input type="date" className="input" value={f.from} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label>
              <span className="label">Hasta</span>
              <input type="date" className="input" value={f.to} onChange={(e) => set({ to: e.target.value })} />
            </label>
            <label className="flex items-end">
              <span className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium">
                <input type="checkbox" checked={f.quote} onChange={(e) => set({ quote: e.target.checked })} className="accent-[rgb(var(--brand))]" />
                Con cotización pendiente
              </span>
            </label>
          </div>
        )}
        <div className="px-4 py-2 text-xs text-ink-3">
          {rows.length} de {s.orders.length} órdenes
        </div>
        <DataTable
          rows={rows}
          rowKey={(o) => o.id}
          onRow={(o) => go('/ordenes/' + o.id)}
          columns={[
            { key: 'id', label: 'Orden', render: (o) => <span className="font-bold text-brand">{o.id}</span> },
            { key: 'f', label: 'Creación', render: (o) => <span className="text-ink-2">{fdate(o.createdAt)}</span> },
            { key: 'p', label: 'Paciente', render: (o) => <span className="font-medium">{patientName(s, o.patient)}</span> },
            { key: 'c', label: 'Cliente / doctor', render: (o) => <span className="text-ink-2">{clientName(s, o.client)}</span> },
            { key: 'n', label: 'Proc.', align: 'right', render: (o) => o.lines.length },
            { key: 'sol', label: 'Solic.', align: 'right', render: (o) => orderProgress(s, o).requested },
            { key: 'aut', label: 'Autoriz.', align: 'right', render: (o) => orderProgress(s, o).authorized },
            {
              key: 'fre',
              label: 'Fresadas',
              align: 'right',
              render: (o) => {
                const p = orderProgress(s, o)
                return (
                  <span className={cx('font-semibold', p.valid === p.authorized && p.authorized > 0 ? 'text-ok' : p.valid > p.authorized ? 'text-bad' : '')}>
                    {p.valid}
                  </span>
                )
              },
            },
            { key: 'pay', label: 'Pago', render: (o) => <PayBadge s={o.payment} /> },
            { key: 'ver', label: 'Verificación', render: (o) => <VerifBadge s={orderStatus(s, o)} /> },
            {
              key: 'cot',
              label: 'Cotiz.',
              align: 'right',
              render: (o) => {
                const n = o.lines.filter((l) => l.authStatus === 'pendiente_cotizacion').length
                return n ? <Badge tone="warn">{n}</Badge> : <span className="text-ink-3">—</span>
              },
            },
            { key: 'or', label: 'Origen', render: (o) => <span className="text-xs text-ink-2">{ORIGIN_LABEL[o.origin]}</span> },
            { key: 'a', label: '', render: (o) => <OrderActions o={o} s={s} /> },
          ]}
          mobileCard={(o) => <OrderCard o={o} s={s} />}
        />
      </div>
      <NewOrderModal
        open={newOpen}
        onClose={() => {
          setNewOpen(false)
          if (query.nueva) go('/ordenes')
        }}
      />
    </div>
  )
}
