// ===== Información de la orden: sus datos, lo que pide el cliente, lo que se cobra, sus papeles y lo que se ha pagado =====
import { Card } from '../ui'
import { go } from '../../store/store'
import { fdate, today } from '../../domain/labels'
import { AREA_LABEL, dueTone, PRIORITY_LABEL } from '../../domain/orderListApi'
import { OrderPayments } from '../payments-api'
import { TechnicianSelect } from '../production-api'
import { OrderFiles, OrderRequest } from '../request-api'
import { OrderPapers } from './OrderPapers'
import { OrderPricing } from './OrderPricing'
import type { OrderApi } from '../../services/queries/orders'

const DUE_CLASS = { bad: 'text-bad', warn: 'text-warn', none: '' } as const

export function OrderInfo({ o, onEditClient }: { o: OrderApi; onEditClient: () => void }) {
  const facts: [string, React.ReactNode][] = [
    ['Cliente', <OrderClient o={o} onEdit={onEditClient} />],
    ['Técnico', <TechnicianSelect orderId={o.id} orderNumber={o.number} technicianId={o.technicianId} />],
    ['Área', AREA_LABEL[o.area]],
    ['Prioridad', PRIORITY_LABEL[o.priority]],
    ['Recibida', `${fdate(o.receivedAt)}${o.fromCatalog ? ', desde el catálogo' : ''}`],
    ['Compromiso', <span className={DUE_CLASS[dueTone(o.dueDate, today())]}>{fdate(o.dueDate)}</span>],
  ]
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <Card title="Datos de la orden">
          <dl className="space-y-2 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-ink-3">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <OrderRequest o={o} />
        <OrderFiles o={o} />
      </div>
      <div className="space-y-4">
        <OrderPricing o={o} />
        <OrderPapers o={o} />
        <OrderPayments o={o} />
      </div>
    </div>
  )
}

/** El cliente, con su ficha si está unida. Las que llegan del Sheet sin un nombre claro se unen aquí. */
function OrderClient({ o, onEdit }: { o: OrderApi; onEdit: () => void }) {
  return (
    <span className="flex flex-col items-end">
      {o.clientId ? (
        <button type="button" className="text-right font-medium text-brand hover:underline" onClick={() => go('/clientes/' + o.clientId)}>
          {o.client}
        </button>
      ) : (
        <span>{o.client}</span>
      )}
      <button type="button" className="text-xs font-normal text-ink-3 underline hover:text-ink" onClick={onEdit}>
        {o.clientId ? 'Cambiar cliente' : 'Unir con un cliente'}
      </button>
    </span>
  )
}
