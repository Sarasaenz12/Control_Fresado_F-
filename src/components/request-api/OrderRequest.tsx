// ===== Paciente, medio de pago y observaciones de una orden =====
// Los ven y los escriben Camila y Leidy. En una orden cancelada solo se leen.
import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Modal } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate } from '../../domain/labels'
import { PAYMENT_METHOD_LABEL } from '../../domain/paymentsApi'
import { consentError, requestBody, toRequestDraft, type OrderRequestApi } from '../../domain/requestApi'
import type { OrderApi } from '../../services/queries/orders'
import { useRequestQuery, useSaveRequest } from '../../services/queries/requests'
import { RequestFields } from './RequestFields'

const consentText = (r: OrderRequestApi) =>
  r.consent ? `Autorización del paciente: la marcó ${r.consent.by} el ${fdate(r.consent.at)}.` : 'El paciente llegó del formulario de Google.'

export function OrderRequest({ o }: { o: OrderApi }) {
  const query = useRequestQuery(o.id)
  const [editing, setEditing] = useState(false)
  return (
    <div role="region" aria-label="Paciente y observaciones">
      <Card title="Paciente y observaciones">
        <QueryState query={query} loadingLabel="Cargando…">
          {(r) => (
            <div className="space-y-3 text-sm">
              <dl className="space-y-2">
                <Fact label="Paciente" value={r.patient?.name} />
                <Fact label="Identificación" value={r.patient?.identification} />
                <Fact label="Medio de pago" value={r.paymentMethod && PAYMENT_METHOD_LABEL[r.paymentMethod]} />
              </dl>
              {r.patient && <p className="text-xs text-ink-3">{consentText(r)}</p>}
              <div>
                <p className="text-ink-3">Observaciones para el laboratorio</p>
                <p className="whitespace-pre-line font-medium">{r.observations ?? 'Ninguna'}</p>
              </div>
              {!o.cancellation && (
                <Button size="sm" icon={Pencil} onClick={() => setEditing(true)} aria-label="Editar paciente y observaciones">
                  Editar
                </Button>
              )}
              {editing && <EditRequestModal orderId={o.id} r={r} onClose={() => setEditing(false)} />}
            </div>
          )}
        </QueryState>
      </Card>
    </div>
  )
}

const Fact = ({ label, value }: { label: string; value?: string | null }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-ink-3">{label}</dt>
    <dd className="text-right font-medium">{value || '—'}</dd>
  </div>
)

function EditRequestModal({ orderId, r, onClose }: { orderId: string; r: OrderRequestApi; onClose: () => void }) {
  const { toast } = useApp()
  const [saved] = useState(() => toRequestDraft(r))
  const [d, setD] = useState(saved)
  const [error, setError] = useState<string | null>(null)
  const mutation = useSaveRequest()
  const save = () => {
    const problem = consentError(d, saved)
    setError(problem)
    if (problem) return
    mutation.mutate(
      { orderId, body: requestBody(d) },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: 'Datos guardados' })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Paciente y observaciones"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <RequestFields d={d} onChange={setD} saved={saved} error={error} />
      </div>
    </Modal>
  )
}
