// ===== Pagos: qué debe cada orden =====
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { go } from '../../store/store'
import { Button, DataTable, SearchInput, Tabs, cx } from '../ui'
import { PageBar } from '../PageBar'
import { QueryState } from '../QueryState'
import { EMPTY_ORDER_QUERY, orderListParams } from '../../domain/orderListApi'
import { canPay, COLLECTION_LABEL, dueText, type CollectionApi } from '../../domain/paymentsApi'
import { formatPrice } from '../../domain/productsApi'
import type { OrderApi } from '../../services/queries/orders'
import { useCollectionQuery, usePaymentCountsQuery } from '../../services/queries/payments'
import { PaymentBadge } from './PaymentBadge'
import { PaymentModal } from './PaymentModals'

const GROUPS = Object.keys(COLLECTION_LABEL) as CollectionApi[]

export function PaymentsFromApi() {
  const [group, setGroup] = useState<CollectionApi>('OWED')
  const [text, setText] = useState('')
  const [page, setPage] = useState(0)
  const [paying, setPaying] = useState<OrderApi | null>(null)
  const counts = usePaymentCountsQuery().data
  const query = useCollectionQuery(group, orderListParams({ ...EMPTY_ORDER_QUERY, text, page }))
  const refund = group === 'REFUND'

  const total = (o: OrderApi) => (o.balance.totalIsFinal || o.pricing.total > 0 ? formatPrice(o.pricing.total) : 'Sin precio')
  const owed = (o: OrderApi) => (refund ? <b className="text-bad">{formatPrice(o.balance.toReturn)}</b> : <b>{dueText(o)}</b>)
  const pay = (o: OrderApi) =>
    canPay(o) && (
      <Button
        size="sm"
        icon={Plus}
        aria-label={`Abonar a la orden ${o.number}`}
        onClick={(e) => {
          e.stopPropagation() // la fila abre la orden
          setPaying(o)
        }}
      >
        Abonar
      </Button>
    )
  const owedLabel = refund ? 'Por devolver' : 'Saldo'

  return (
    <>
      <div className="mb-4">
        <Tabs
          value={group}
          onChange={(g) => {
            setGroup(g)
            setPage(0)
          }}
          tabs={GROUPS.map((value) => ({ value, label: COLLECTION_LABEL[value], count: counts?.[value] }))}
        />
      </div>
      <div className="card">
        <div className="border-b border-line p-3 sm:p-4">
          <SearchInput
            value={text}
            onChange={(v) => {
              setText(v)
              setPage(0)
            }}
            placeholder="N.º de orden o cliente…"
          />
        </div>
        <QueryState
          query={query}
          isEmpty={(r) => !r.items.length}
          loadingLabel="Cargando pagos…"
          emptyTitle={text.trim() ? 'Ninguna orden coincide' : 'No hay órdenes aquí'}
          emptyBody={text.trim() ? 'Prueba con otro número o cliente.' : 'Cuando una orden esté en este estado, sale en esta lista.'}
        >
          {(r) => (
            <div className={cx(query.isFetching && 'opacity-60')}>
              <PageBar total={r.total} page={page} noun="órdenes" onPage={setPage} />
              <DataTable
                rows={r.items}
                rowKey={(o) => o.id}
                onRow={(o) => go('/ordenes/' + o.id)}
                columns={[
                  { key: 'n', label: 'Orden', render: (o) => <span className="font-bold text-brand">{o.number}</span> },
                  { key: 'c', label: 'Cliente', render: (o) => <span className="font-medium">{o.client}</span> },
                  { key: 't', label: 'Total', align: 'right', render: total },
                  { key: 'p', label: 'Pagado', align: 'right', render: (o) => formatPrice(o.balance.paid) },
                  { key: 's', label: owedLabel, align: 'right', render: owed },
                  { key: 'e', label: 'Estado', render: (o) => <PaymentBadge status={o.paymentStatus} /> },
                  { key: 'a', label: '', align: 'right', render: pay },
                ]}
                mobileCard={(o) => (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-brand">{o.number}</span>
                      <PaymentBadge status={o.paymentStatus} />
                    </div>
                    <p className="font-medium">{o.client}</p>
                    <div className="mt-1 flex items-end justify-between gap-2">
                      <p className="text-xs text-ink-3">
                        Total {total(o)} · pagado {formatPrice(o.balance.paid)}
                        <span className="block text-sm text-ink">
                          {owedLabel}: {owed(o)}
                        </span>
                      </p>
                      {pay(o)}
                    </div>
                  </div>
                )}
              />
            </div>
          )}
        </QueryState>
      </div>
      {paying && <PaymentModal o={paying} onClose={() => setPaying(null)} />}
    </>
  )
}
