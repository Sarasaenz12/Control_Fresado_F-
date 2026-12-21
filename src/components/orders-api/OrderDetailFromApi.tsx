// ===== Ficha de una orden leída del servidor =====
// Cabecera (cliente, área, prioridad, fechas, pago) y procedimientos con su autorización, que Camila cambia aquí.
import { useState } from 'react'
import { ArrowLeft, ArrowLeftRight } from 'lucide-react'
import { go } from '../../store/store'
import { Alert, Badge, Button, Card, DataTable, Modal, PageHeader, Select, Spinner } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { AREA_LABEL, dueTone, PAYMENT_LABEL, PRIORITY_LABEL } from '../../domain/orderListApi'
import { AUTHORIZATION_LABEL, otherArea, procedureSummary, type AuthorizationApi } from '../../domain/orderDetailApi'
import { VerificationFromApi } from './VerificationFromApi'
import { AuditEntry } from '../history-api'
import { useChangeArea, useOrderHistoryQuery, useOrderQuery, useSetAuthorization, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

const DUE_CLASS = { bad: 'text-bad', warn: 'text-warn', none: '' } as const
const AUTH_OPTIONS = Object.entries(AUTHORIZATION_LABEL).map(([value, label]) => ({ value, label }))

export function OrderDetailFromApi({ id }: { id: string }) {
  const query = useOrderQuery(id)
  return (
    <div className="anim-in">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => go('/ordenes')} className="mb-2">
        Órdenes
      </Button>
      <QueryState query={query} isEmpty={() => false} loadingLabel="Cargando la orden…">
        {(o) => <OrderView o={o} />}
      </QueryState>
    </div>
  )
}

function OrderView({ o }: { o: OrderApi }) {
  const [areaOpen, setAreaOpen] = useState(false)
  const sum = procedureSummary(o.procedures)
  const facts: [string, React.ReactNode][] = [
    ['Cliente', o.client],
    ['Área', AREA_LABEL[o.area]],
    ['Prioridad', PRIORITY_LABEL[o.priority]],
    ['Recibida', fdate(o.receivedAt.slice(0, 10))],
    ['Compromiso', <span className={DUE_CLASS[dueTone(o.dueDate, today())]}>{fdate(o.dueDate)}</span>],
    ['Pago', o.paymentStatus ? PAYMENT_LABEL[o.paymentStatus] : 'No informado'],
  ]
  return (
    <>
      <PageHeader
        title={`Orden ${o.number}`}
        subtitle={`${sum.countable} pieza(s) cuentan de ${sum.requested} pedidas${sum.quoting ? ` · ${sum.quoting} en cotización` : ''}${sum.rejected ? ` · ${sum.rejected} rechazada(s)` : ''}`}
        actions={
          <Button icon={ArrowLeftRight} onClick={() => setAreaOpen(true)}>
            Cambiar a {AREA_LABEL[otherArea(o.area)].toLowerCase()}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {o.priority === 'PRIME' && <Badge tone="brand">Prime</Badge>}
        {o.pendingQuote && <Badge tone="warn">Cotización pendiente</Badge>}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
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
        <Card title="Procedimientos" className="lg:col-span-2" pad={false}>
          <Procedures o={o} />
        </Card>
      </div>
      <div className="mt-4">
        <VerificationFromApi orderId={o.id} />
      </div>
      <OrderHistory o={o} />
      <AreaModal o={o} open={areaOpen} onClose={() => setAreaOpen(false)} />
    </>
  )
}

/** Cada procedimiento con su autorización; cambiarla la guarda al instante en el servidor. */
function Procedures({ o }: { o: OrderApi }) {
  const mutation = useSetAuthorization()
  const select = (p: ProcedureApi) => (
    <Select
      aria-label={`Autorización de ${p.workType}`}
      value={p.authorization}
      disabled={mutation.isPending}
      onChange={(v) => v !== p.authorization && mutation.mutate({ id: o.id, procedureId: p.id, authorization: v as AuthorizationApi })}
      options={AUTH_OPTIONS}
      className="w-56"
    />
  )
  return (
    <div>
      {mutation.isError && (
        <div className="p-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
      {mutation.isPending && <Spinner label="Guardando…" />}
      <DataTable
        rows={o.procedures}
        rowKey={(p) => p.id}
        columns={[
          { key: 'w', label: 'Trabajo', render: (p) => <b>{p.workType}</b> },
          { key: 'n', label: 'Piezas', align: 'right', render: (p) => p.pieces },
          { key: 't', label: 'Dientes', render: (p) => p.teeth ?? '—' },
          { key: 'c', label: 'Color', render: (p) => p.color ?? '—' },
          { key: 'a', label: 'Autorización', render: select },
        ]}
        mobileCard={(p) => (
          <div className="space-y-2">
            <p>
              <b>{p.workType}</b> · {p.pieces} pieza(s)
            </p>
            <p className="text-xs text-ink-3">
              Dientes {p.teeth ?? '—'} · color {p.color ?? '—'}
            </p>
            {select(p)}
          </div>
        )}
      />
    </div>
  )
}

/** Cambiar el área cambia en qué grupo cuentan sus piezas en los reportes: se confirma antes. */
function AreaModal({ o, open, onClose }: { o: OrderApi; open: boolean; onClose: () => void }) {
  const mutation = useChangeArea()
  const to = otherArea(o.area)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Cambiar la orden ${o.number} a ${AREA_LABEL[to].toLowerCase()}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ id: o.id, area: to }, { onSuccess: onClose })}
          >
            Cambiar a {AREA_LABEL[to].toLowerCase()}
          </Button>
        </>
      }
    >
      <p className="text-sm">
        La orden pasa de <b>{AREA_LABEL[o.area]}</b> a <b>{AREA_LABEL[to]}</b>. Los reportes contarán sus piezas en el área nueva. El cambio queda registrado
        con quién lo hizo y cuándo, y se puede revertir.
      </p>
      {mutation.isError && (
        <div className="mt-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
    </Modal>
  )
}

/** Historial de la orden (P9d: el cambio de área queda con antes, después, quién y cuándo), de lo más reciente a lo más antiguo. */
function OrderHistory({ o }: { o: OrderApi }) {
  const query = useOrderHistoryQuery(o)
  return (
    <div role="region" aria-label="Historial de la orden" className="mt-4">
      <Card title="Historial de la orden" subtitle="Creación, área, pago, autorización y estado de producción. No se edita ni se borra." pad={false}>
        <QueryState query={query} isEmpty={(h) => !h.length} loadingLabel="Cargando historial…" emptyTitle="Sin movimientos registrados">
          {(h) => (
            <ul>
              {h.map((e) => (
                <AuditEntry key={e.id} e={e} />
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
    </div>
  )
}
