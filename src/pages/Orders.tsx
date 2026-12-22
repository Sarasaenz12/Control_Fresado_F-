import { useEffect, useMemo, useState } from 'react'
import { Plus, SlidersHorizontal, FileQuestion } from 'lucide-react'
import { go, useApp, useRoute } from '../store/store'
import { Badge, Button, DataTable, PageHeader, SearchInput, Tabs, cx } from '../components/ui'
import { PayBadge, VerifBadge, clientName, patientName } from '../components/domain'
import { orderProgress, orderStatus } from '../domain/rules'
import { ORIGIN_LABEL, fdate } from '../domain/labels'
import { EMPTY_FILTERS, activeFilterCount, filterOrders, millingTone, type OrderFilters } from '../domain/orderFilters'
import { NewOrderModal } from '../components/orders/NewOrderModal'
import { OrderActions, OrderCard } from '../components/orders/OrderRows'
import { OrderFilterPanel } from '../components/orders/OrderFilterPanel'
import { NewOrderFromApi, OrdersApiTabs, OrdersFromApi, type OrdersApiTab } from '../components/orders-api'
import type { OpenStageApi } from '../services/queries/orders'
import { USE_API } from '../services/dataSource'

const TONE = { ok: 'text-ok', bad: 'text-bad', none: '' } as const

/** En modo API la lista sale del servidor; en local, del almacén del prototipo. */
export function OrdersPage({ tab = 'pendientes' }: { tab?: OrderListTab }) {
  return USE_API ? <OrdersApiPage key={tab} tab={tab} /> : <OrdersLocalPage />
}

type OrderListTab = Exclude<OrdersApiTab, 'revision'>
/** Qué muestra cada pestaña; el historial son todas, sin etapa. */
const TAB: Record<OrderListTab, { stage?: OpenStageApi; subtitle: string }> = {
  pendientes: { stage: 'PENDING', subtitle: 'Las que tienen algún trabajo sin entregar.' },
  'por-revisar': { stage: 'REVIEW', subtitle: 'Ya entregadas: ábrelas y asocia el disco con que se fresó cada trabajo.' },
  historial: { subtitle: 'Todas las órdenes, también las entregadas y las canceladas.' },
}

function OrdersApiPage({ tab }: { tab: OrderListTab }) {
  const { query } = useRoute()
  // `?nueva=1` (desde el Inicio o el menú) abre el formulario al entrar.
  const [newOpen, setNewOpen] = useState(query.nueva === '1')
  useEffect(() => {
    if (query.nueva === '1') setNewOpen(true)
  }, [query.nueva])
  return (
    <div className="anim-in">
      <PageHeader
        title="Órdenes"
        subtitle={TAB[tab].subtitle}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setNewOpen(true)}>
            Nueva orden
          </Button>
        }
      />
      <OrdersApiTabs value={tab} />
      <OrdersFromApi stage={TAB[tab].stage} />
      {newOpen && <NewOrderFromApi onClose={() => setNewOpen(false)} />}
    </div>
  )
}

function OrdersLocalPage() {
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
        {showFilters && <OrderFilterPanel f={f} set={set} catalogs={s.catalogs} />}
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
                return <span className={cx('font-semibold', TONE[millingTone(p)])}>{p.valid}</span>
              },
            },
            { key: 'pay', label: 'Pago', render: (o) => <PayBadge s={o.payment} /> },
            { key: 'ver', label: 'Verificación', render: (o) => <VerifBadge s={orderStatus(s, o)} /> },
            {
              key: 'cot',
              label: 'Cotiz.',
              align: 'right',
              render: (o) => {
                const n = orderProgress(s, o).quoting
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
