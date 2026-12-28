// ===== Trabajos de la orden =====
// Una tarjeta por trabajo, como en el prototipo: piezas pedidas, autorizadas y fresadas, y lo que se puede hacer con él.
import { useState } from 'react'
import { Pencil, Plus, RotateCcw, ScanLine, Trash2 } from 'lucide-react'
import { useIsAdmin } from '../../auth/role'
import { go } from '../../store/store'
import { Alert, Badge, Button, Select, Spinner, Stat } from '../ui'
import { errorMessage } from '../QueryState'
import { AUTHORIZATION_LABEL, authorizationOptions, type AuthorizationApi } from '../../domain/orderDetailApi'
import { workPriceText } from '../../domain/orderPriceApi'
import { differenceText, isVerifiable, LINE_STATUS_LABEL, LINE_STATUS_TONE, verifyPath } from '../../domain/verificationApi'
import { useOrderTrackingQuery, useSetAuthorization, type OrderApi, type ProcedureApi } from '../../services/queries/orders'
import { useVerificationStatusQuery } from '../../services/queries/verification'
import { ReprocessModal } from './ReprocessModal'
import { RemoveWorkModal, WorkModal } from './WorkModals'
import { WorkQuote } from './WorkQuote'

type Editing = { kind: 'save' | 'remove' | 'reprocess'; work?: ProcedureApi }

/** Se agregan, y se cambian o quitan hasta que están listos. La autorización, que es de Camila, se guarda al instante. */
export function OrderWorks({ o }: { o: OrderApi }) {
  const isAdmin = useIsAdmin()
  const tracking = useOrderTrackingQuery(o.id).data
  const lines = useVerificationStatusQuery(o.id, isAdmin).data?.lines
  const mutation = useSetAuthorization()
  const [editing, setEditing] = useState<Editing | null>(null)
  const stateOf = (p?: ProcedureApi) => tracking?.procedures.find((t) => t.procedureId === p?.id)?.state
  // Sin saber en qué va el trabajo no se ofrece cambiarlo; el servidor lo revisa de todos modos.
  const editable = (p: ProcedureApi) => !o.cancellation && ['RECEIVED', 'IN_PRODUCTION'].includes(stateOf(p) ?? '')
  const modal = { o, inProduction: stateOf(editing?.work) === 'IN_PRODUCTION', onClose: () => setEditing(null) }

  const card = (p: ProcedureApi) => {
    const line = lines?.find((l) => l.procedureId === p.id)
    return (
      <li key={p.id} role="group" aria-label={p.workType} className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold">{p.workType}</p>
            <p className="text-xs text-ink-3">
              Dientes {p.teeth ?? '—'} · color {p.color ?? '—'}
            </p>
            {p.details && <p className="text-sm text-ink-2">{p.details}</p>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {line && <Badge tone={LINE_STATUS_TONE[line.status]}>{LINE_STATUS_LABEL[line.status]}</Badge>}
            {/* Esperar el precio no frena el fresado: se avisa junto al avance. */}
            {(p.authorization === 'PENDING_QUOTE' || !line) && (
              <Badge tone={p.authorization === 'PENDING_QUOTE' ? 'warn' : 'mute'}>{AUTHORIZATION_LABEL[p.authorization]}</Badge>
            )}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Solicitadas" value={p.pieces} />
          <Stat label="Autorizadas" value={p.authorization === 'REJECTED' ? 0 : p.pieces} />
          {line && isVerifiable(line.status) && (
            <>
              <Stat label="Fresadas" value={line.valid} />
              <Stat label="Diferencia" value={differenceText(line.difference)} tone={line.difference === 0 ? 'ok' : line.valid ? 'bad' : undefined} />
            </>
          )}
        </div>
        {p.authorization !== 'REJECTED' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-ink-3">Precio</span>
            <span className="font-medium">{workPriceText(p.price)}</span>
            <WorkQuote o={o} work={p} />
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {line && isVerifiable(line.status) && (
            <Button size="sm" variant="primary" icon={ScanLine} onClick={() => go(verifyPath(o.id, p.id))} aria-label={`Verificar ${p.workType}`}>
              Verificar
            </Button>
          )}
          {line && line.valid > 0 && (
            <Button size="sm" icon={RotateCcw} onClick={() => setEditing({ kind: 'reprocess', work: p })} aria-label={`Registrar reproceso de ${p.workType}`}>
              Reproceso
            </Button>
          )}
          {editable(p) && (
            <>
              <Button size="sm" icon={Pencil} onClick={() => setEditing({ kind: 'save', work: p })} aria-label={`Cambiar ${p.workType}`}>
                Editar
              </Button>
              {o.procedures.length > 1 && (
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setEditing({ kind: 'remove', work: p })} aria-label={`Quitar ${p.workType}`}>
                  Quitar
                </Button>
              )}
            </>
          )}
          {isAdmin && (
            <Select
              aria-label={`Autorización de ${p.workType}`}
              value={p.authorization}
              disabled={mutation.isPending}
              onChange={(v) => v !== p.authorization && mutation.mutate({ id: o.id, procedureId: p.id, authorization: v as AuthorizationApi })}
              options={authorizationOptions(p)}
              className="w-56 sm:ml-auto"
            />
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="space-y-3">
      {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
      {mutation.isPending && <Spinner label="Guardando…" />}
      <ul className="space-y-3">{o.procedures.map(card)}</ul>
      {!o.cancellation && (
        <Button icon={Plus} onClick={() => setEditing({ kind: 'save' })}>
          Agregar trabajo
        </Button>
      )}
      {editing?.kind === 'save' && <WorkModal {...modal} work={editing.work} />}
      {editing?.kind === 'remove' && editing.work && <RemoveWorkModal {...modal} work={editing.work} />}
      {editing?.kind === 'reprocess' && <ReprocessModal orderId={o.id} procedureId={editing.work?.id} onClose={modal.onClose} />}
    </div>
  )
}
