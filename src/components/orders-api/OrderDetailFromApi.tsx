// ===== Ficha de una orden leída del servidor =====
// Cabecera (cliente, área, prioridad, fechas, pago) y procedimientos con su autorización, que Camila cambia aquí.
// También los estados de la orden completa: «Falta información» (solo avisa) y «Cancelada» (con motivo; se reabre).
import { useState } from 'react'
import { ArrowLeft, ArrowLeftRight, Ban, CircleAlert, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useIsAdmin } from '../../auth/role'
import { go } from '../../store/store'
import { Alert, Badge, Button, Card, DataTable, Field, Modal, PageHeader, Select, Spinner } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { AREA_LABEL, dueTone, PAYMENT_LABEL, PRIORITY_LABEL } from '../../domain/orderListApi'
import { AUTHORIZATION_LABEL, otherArea, procedureSummary, statusNoteError, type AuthorizationApi } from '../../domain/orderDetailApi'
import { OrderPricing } from './OrderPricing'
import { RemoveWorkModal, WorkModal } from './WorkModals'
import { VerificationFromApi } from './VerificationFromApi'
import { ReopenWorkModal, TechnicianSelect } from '../production-api'
import { ClientPicker } from '../clients-api'
import { AuditEntry } from '../history-api'
import {
  useCancelOrder,
  useChangeArea,
  useClearMissingInfo,
  useMarkMissingInfo,
  useOrderHistoryQuery,
  useOrderQuery,
  useOrderTrackingQuery,
  useReopenOrder,
  useSetAuthorization,
  useSetOrderClient,
  type OrderApi,
  type ProcedureApi,
} from '../../services/queries/orders'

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

/** Diálogo abierto en la ficha: cambiar área, marcar qué falta, cancelar o reabrir. */
type Dialog = 'client' | 'area' | 'missing' | 'cancel' | 'reopen' | null

function OrderView({ o }: { o: OrderApi }) {
  // Área, autorización, discos, historial y devolver a producción son de Camila.
  const isAdmin = useIsAdmin()
  const [dialog, setDialog] = useState<Dialog>(null)
  const close = () => setDialog(null)
  const cancelled = o.cancellation !== null
  const sum = procedureSummary(o.procedures)
  const facts: [string, React.ReactNode][] = [
    ['Cliente', <OrderClient o={o} onEdit={() => setDialog('client')} />],
    ['Técnico', <TechnicianSelect orderId={o.id} orderNumber={o.number} technicianId={o.technicianId} />],
    ['Área', AREA_LABEL[o.area]],
    ['Prioridad', PRIORITY_LABEL[o.priority]],
    ['Recibida', fdate(o.receivedAt)],
    ['Compromiso', <span className={DUE_CLASS[dueTone(o.dueDate, today())]}>{fdate(o.dueDate)}</span>],
    ['Pago', o.paymentStatus ? PAYMENT_LABEL[o.paymentStatus] : 'No informado'],
  ]
  return (
    <>
      <PageHeader
        title={`Orden ${o.number}`}
        subtitle={`${sum.countable} pieza(s) cuentan de ${sum.requested} pedidas${sum.quoting ? ` · ${sum.quoting} en cotización` : ''}${sum.rejected ? ` · ${sum.rejected} rechazada(s)` : ''}`}
        actions={
          <>
            {!cancelled && (
              <>
                <Button icon={CircleAlert} onClick={() => setDialog('missing')}>
                  Falta información
                </Button>
                <Button icon={Ban} onClick={() => setDialog('cancel')}>
                  Cancelar orden
                </Button>
              </>
            )}
            {isAdmin && (
              <Button icon={ArrowLeftRight} onClick={() => setDialog('area')}>
                Cambiar a {AREA_LABEL[otherArea(o.area)].toLowerCase()}
              </Button>
            )}
          </>
        }
      />
      {isAdmin && <StageNotice o={o} />}
      <StatusNotices o={o} onEdit={() => setDialog('missing')} onReopen={() => setDialog('reopen')} />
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
        <OrderPricing o={o} />
      </div>
      {isAdmin && (
        <>
          <div className="mt-4">
            <VerificationFromApi orderId={o.id} />
          </div>
          <OrderHistory o={o} />
        </>
      )}
      {dialog === 'client' && <ClientModal o={o} onClose={close} />}
      <AreaModal o={o} open={dialog === 'area'} onClose={close} />
      <MissingInfoModal o={o} open={dialog === 'missing'} onClose={close} />
      <CancelModal o={o} open={dialog === 'cancel'} onClose={close} />
      <ReopenModal o={o} open={dialog === 'reopen'} onClose={close} />
    </>
  )
}

/**
 * Avisa que la orden está por revisar, y deja devolver a producción lo entregado por error: al entregarse completa, la
 * orden ya no está en el tablero.
 */
function StageNotice({ o }: { o: OrderApi }) {
  const tracking = useOrderTrackingQuery(o.id).data
  const [reopening, setReopening] = useState<ProcedureApi | null>(null)
  if (!tracking || tracking.stage === 'PENDING' || o.cancellation) return null
  const delivered = o.procedures.filter((p) => tracking.procedures.some((t) => t.procedureId === p.id && t.delivered))
  return (
    <div className="mb-4 space-y-2">
      {tracking.stage === 'REVIEW' && (
        <Alert tone="info">
          <b>Por revisar:</b> ya se entregó. Asocia el disco de cada trabajo en «Verificación de fresado»; cuando todas las piezas tengan disco, queda solo en
          el historial.
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        {delivered.map((p) => (
          <Button key={p.id} size="sm" variant="ghost" icon={RotateCcw} onClick={() => setReopening(p)}>
            Devolver a producción: {p.workType}
          </Button>
        ))}
      </div>
      {reopening && (
        <ReopenWorkModal
          card={{ orderId: o.id, orderNumber: o.number, procedureId: reopening.id, workType: reopening.workType }}
          to="READY"
          onClose={() => setReopening(null)}
        />
      )}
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

function ClientModal({ o, onClose }: { o: OrderApi; onClose: () => void }) {
  const [clientId, setClientId] = useState('')
  const mutation = useSetOrderClient()
  const save = () => mutation.mutate({ id: o.id, clientId }, { onSuccess: onClose })
  return (
    <Modal
      open
      onClose={onClose}
      title={o.clientId ? 'Cambiar el cliente de la orden' : 'Unir la orden con un cliente'}
      subtitle={`La orden ${o.number} dice «${o.client}».`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} disabled={!clientId} loading={mutation.isPending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="min-h-64 space-y-3">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <ClientPicker value={clientId} onChange={setClientId} />
      </div>
    </Modal>
  )
}

/** Cada procedimiento con su autorización, que se guarda al instante. Se agregan, y se cambian o quitan hasta que están listos. */
function Procedures({ o }: { o: OrderApi }) {
  const isAdmin = useIsAdmin()
  const tracking = useOrderTrackingQuery(o.id).data
  const [editing, setEditing] = useState<{ kind: 'save' | 'remove'; work?: ProcedureApi } | null>(null)
  const stateOf = (p?: ProcedureApi) => tracking?.procedures.find((t) => t.procedureId === p?.id)?.state
  // Sin saber en qué va el trabajo no se ofrece cambiarlo; el servidor lo revisa de todos modos.
  const editable = (p: ProcedureApi) => !o.cancellation && ['RECEIVED', 'IN_PRODUCTION'].includes(stateOf(p) ?? '')
  const actions = (p: ProcedureApi) =>
    editable(p) && (
      <span className="flex justify-end">
        <Button
          size="sm"
          variant="ghost"
          icon={Pencil}
          onClick={() => setEditing({ kind: 'save', work: p })}
          aria-label={`Cambiar ${p.workType}`}
          title="Cambiar"
        />
        {o.procedures.length > 1 && (
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => setEditing({ kind: 'remove', work: p })}
            aria-label={`Quitar ${p.workType}`}
            title="Quitar"
          />
        )}
      </span>
    )
  const modal = { o, inProduction: stateOf(editing?.work) === 'IN_PRODUCTION', onClose: () => setEditing(null) }
  const mutation = useSetAuthorization()
  const select = (p: ProcedureApi) =>
    !isAdmin ? (
      AUTHORIZATION_LABEL[p.authorization]
    ) : (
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
          { key: 'e', label: '', align: 'right', render: actions },
        ]}
        mobileCard={(p) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p>
                <b>{p.workType}</b> · {p.pieces} pieza(s)
              </p>
              {actions(p)}
            </div>
            <p className="text-xs text-ink-3">
              Dientes {p.teeth ?? '—'} · color {p.color ?? '—'}
            </p>
            {select(p)}
          </div>
        )}
      />
      {!o.cancellation && (
        <div className="border-t border-line p-3">
          <Button size="sm" icon={Plus} onClick={() => setEditing({ kind: 'save' })}>
            Agregar trabajo
          </Button>
        </div>
      )}
      {editing?.kind === 'save' && <WorkModal {...modal} work={editing.work} />}
      {editing?.kind === 'remove' && editing.work && <RemoveWorkModal {...modal} work={editing.work} />}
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
      <Card title="Historial de la orden" subtitle="Creación, área, pago, precio, autorización y estado de producción. No se edita ni se borra." pad={false}>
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

/** Avisos del estado de la orden completa: cancelada (con motivo y botón para reabrir) y qué le falta. */
function StatusNotices({ o, onEdit, onReopen }: { o: OrderApi; onEdit: () => void; onReopen: () => void }) {
  const clear = useClearMissingInfo()
  if (!o.cancellation && !o.missingInfo) return null
  return (
    <div className="mb-4 space-y-2">
      {o.cancellation && (
        <Alert tone="bad">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <b>Orden cancelada</b> el {fdate(o.cancellation.at)}: <span>{o.cancellation.reason}</span>. Sus trabajos no están en el tablero ni cuentan en la
              producción.
            </p>
            <Button size="sm" icon={RotateCcw} onClick={onReopen}>
              Reabrir orden
            </Button>
          </div>
        </Alert>
      )}
      {o.missingInfo && (
        <Alert tone="warn">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <b>Falta información:</b> <span>{o.missingInfo}</span>
            </p>
            <div className="flex gap-1.5">
              {!o.cancellation && (
                <Button size="sm" variant="ghost" onClick={onEdit}>
                  Editar
                </Button>
              )}
              <Button size="sm" loading={clear.isPending} disabled={clear.isPending} onClick={() => clear.mutate({ id: o.id })}>
                Quitar aviso
              </Button>
            </div>
          </div>
          {clear.isError && <p className="mt-1 text-sm">{errorMessage(clear.error)}</p>}
        </Alert>
      )}
    </div>
  )
}

/**
 * Diálogo con un texto obligatorio (qué falta o el motivo): valida de 3 a 200 caracteres antes de enviar y muestra
 * el error del servidor dentro del mismo diálogo.
 */
function NoteModal({
  open,
  onClose,
  title,
  label,
  confirm,
  initial = '',
  children,
  mutation,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  title: string
  label: string
  confirm: string
  initial?: string
  children?: React.ReactNode
  mutation: { isPending: boolean; isError: boolean; error: unknown; reset: () => void }
  onSubmit: (note: string, done: () => void) => void
}) {
  const [note, setNote] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const finish = () => (setNote(''), setError(null), mutation.reset(), onClose())
  const submit = () => {
    const invalid = statusNoteError(note)
    setError(invalid)
    if (!invalid) onSubmit(note.trim(), finish)
  }
  return (
    <Modal
      open={open}
      onClose={finish}
      title={title}
      footer={
        <>
          <Button onClick={finish}>Volver</Button>
          <Button variant="primary" loading={mutation.isPending} disabled={mutation.isPending} onClick={submit}>
            {confirm}
          </Button>
        </>
      }
    >
      {children}
      <div className="mt-3">
        <Field label={label} error={error ?? undefined} required>
          <textarea aria-label={label} className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      {mutation.isError && (
        <div className="mt-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
    </Modal>
  )
}

function MissingInfoModal({ o, open, onClose }: { o: OrderApi; open: boolean; onClose: () => void }) {
  const mutation = useMarkMissingInfo()
  return (
    <NoteModal
      key={`${open}-${o.missingInfo ?? ''}`}
      open={open}
      onClose={onClose}
      title={`Falta información en la orden ${o.number}`}
      label="Qué falta"
      confirm="Guardar"
      initial={o.missingInfo ?? ''}
      mutation={mutation}
      onSubmit={(note, done) => mutation.mutate({ id: o.id, note }, { onSuccess: done })}
    >
      <p className="text-sm">El aviso se ve en la orden y en sus tarjetas del tablero. No bloquea nada: los trabajos se pueden seguir moviendo.</p>
    </NoteModal>
  )
}

function CancelModal({ o, open, onClose }: { o: OrderApi; open: boolean; onClose: () => void }) {
  const mutation = useCancelOrder()
  return (
    <NoteModal
      open={open}
      onClose={onClose}
      title={`Cancelar la orden ${o.number}`}
      label="Motivo"
      confirm="Cancelar orden"
      mutation={mutation}
      onSubmit={(reason, done) => mutation.mutate({ id: o.id, reason }, { onSuccess: done })}
    >
      <p className="text-sm">
        La orden conserva su número; sus trabajos salen del tablero y no cuentan en la producción. Si ya hay algo entregado no se puede cancelar: rechaza los
        trabajos pendientes. Se puede reabrir después.
      </p>
    </NoteModal>
  )
}

function ReopenModal({ o, open, onClose }: { o: OrderApi; open: boolean; onClose: () => void }) {
  const mutation = useReopenOrder()
  return (
    <NoteModal
      open={open}
      onClose={onClose}
      title={`Reabrir la orden ${o.number}`}
      label="Motivo"
      confirm="Reabrir orden"
      mutation={mutation}
      onSubmit={(note, done) => mutation.mutate({ id: o.id, note }, { onSuccess: done })}
    >
      <p className="text-sm">Sus trabajos vuelven al tablero en el estado donde estaban.</p>
    </NoteModal>
  )
}
