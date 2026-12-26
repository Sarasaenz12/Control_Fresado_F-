// ===== Diálogos de la orden completa =====
// Cambiar el cliente o el área, marcar qué falta, cancelar y reabrir.
import { useState } from 'react'
import { Alert, Button, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { AREA_LABEL } from '../../domain/orderListApi'
import { otherArea, statusNoteError } from '../../domain/orderDetailApi'
import { ClientPicker } from '../clients-api'
import { useCancelOrder, useChangeArea, useMarkMissingInfo, useReopenOrder, useSetOrderClient, type OrderApi } from '../../services/queries/orders'

/** Diálogo abierto en la ficha. */
export type OrderDialog = 'client' | 'area' | 'missing' | 'cancel' | 'reopen' | null

export function OrderDialogs({ o, dialog, onClose }: { o: OrderApi; dialog: OrderDialog; onClose: () => void }) {
  return (
    <>
      {dialog === 'client' && <ClientModal o={o} onClose={onClose} />}
      <AreaModal o={o} open={dialog === 'area'} onClose={onClose} />
      <MissingInfoModal o={o} open={dialog === 'missing'} onClose={onClose} />
      <CancelModal o={o} open={dialog === 'cancel'} onClose={onClose} />
      <ReopenModal o={o} open={dialog === 'reopen'} onClose={onClose} />
    </>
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
