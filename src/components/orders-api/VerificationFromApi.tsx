// ===== Verificación de fresado y reprocesos de una orden, contra el servidor =====
// Camila confirma por procedimiento cuántas piezas válidas salieron y con qué disco. El servidor calcula lo que falta
// o sobra y el estado de la orden; un disco de otra área se advierte, no se bloquea (P9b). Un reproceso rehace piezas
// de un fresado ya verificado: suma a las físicas, nunca a las válidas. Lo revertido se conserva marcado y deja de
// contar: la corrección es registrar de nuevo.
import { useState } from 'react'
import { ClipboardCheck, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import { go } from '../../store/store'
import { Badge, Button, Card } from '../ui'
import { QueryState } from '../QueryState'
import { fdate, fdatetime } from '../../domain/labels'
import {
  differenceText,
  discTag,
  isVerifiable,
  LINE_STATUS_LABEL,
  LINE_STATUS_TONE,
  ORDER_VERIFICATION_LABEL,
  ORDER_VERIFICATION_TONE,
  verifyPath,
} from '../../domain/verificationApi'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'
import {
  useReprocessesQuery,
  useVerificationsQuery,
  useVerificationStatusQuery,
  type ReprocessApi,
  type VerificationApi,
} from '../../services/queries/verification'
import { ReprocessModal } from './ReprocessModal'
import { Reverted, RevertReprocessModal, RevertVerificationModal } from './RevertModals'

type Dialog = { kind: 'reprocess'; v: VerificationApi } | { kind: 'revert-verification'; v: VerificationApi } | { kind: 'revert-reprocess'; r: ReprocessApi }

export function VerificationFromApi({ orderId }: { orderId: string }) {
  const status = useVerificationStatusQuery(orderId)
  const verifications = useVerificationsQuery(orderId)
  const reprocesses = useReprocessesQuery(orderId)
  const discs = useDiscsQuery({})
  const byId = new Map((discs.data ?? []).map((d) => [d.id, d]))
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const close = () => setDialog(null)
  return (
    <Card title="Verificación de fresado" icon={ClipboardCheck} pad={false}>
      <QueryState query={status} isEmpty={() => false} loadingLabel="Cargando la verificación…">
        {(s) => (
          <div className="divide-y divide-line">
            <div className="flex flex-wrap items-center justify-between gap-2 p-4">
              <Badge tone={ORDER_VERIFICATION_TONE[s.status]}>{ORDER_VERIFICATION_LABEL[s.status]}</Badge>
              <span className="text-sm text-ink-2">
                {s.progress.valid} de {s.progress.requested} pieza(s) válidas · {s.progress.percent}%
              </span>
            </div>
            {s.lines.map((l) => (
              <div key={l.procedureId} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{l.workType}</p>
                    <p className="text-xs text-ink-3">
                      {l.valid} de {l.requested} válidas · {differenceText(l.difference)}
                      {l.reprocessed > 0 && ` · ${l.reprocessed} rehecha(s)`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={LINE_STATUS_TONE[l.status]}>{LINE_STATUS_LABEL[l.status]}</Badge>
                    {isVerifiable(l.status) && (
                      <Button size="sm" variant="primary" onClick={() => go(verifyPath(orderId, l.procedureId))} aria-label={`Verificar ${l.workType}`}>
                        Verificar
                      </Button>
                    )}
                  </div>
                </div>
                <ul className="space-y-1 text-sm">
                  {(verifications.data ?? [])
                    .filter((v) => v.procedureId === l.procedureId)
                    .map((v) => (
                      <VerificationRow
                        key={v.id}
                        v={v}
                        disc={byId.get(v.discId)}
                        reprocesses={(reprocesses.data ?? []).filter((r) => r.originalVerificationId === v.id)}
                        discs={byId}
                        canReprocess={isVerifiable(l.status)}
                        open={setDialog}
                      />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </QueryState>
      {dialog?.kind === 'reprocess' && <ReprocessModal orderId={orderId} procedureId={dialog.v.procedureId} originalId={dialog.v.id} onClose={close} />}
      {dialog?.kind === 'revert-verification' && (
        <RevertVerificationModal
          orderId={orderId}
          id={dialog.v.id}
          title={`Revertir ${discTag(byId.get(dialog.v.discId))} · ${dialog.v.pieces} pieza(s)`}
          onClose={close}
        />
      )}
      {dialog?.kind === 'revert-reprocess' && (
        <RevertReprocessModal
          orderId={orderId}
          id={dialog.r.id}
          title={`Revertir reproceso ${discTag(byId.get(dialog.r.discId))} · ${dialog.r.pieces} pieza(s)`}
          onClose={close}
        />
      )}
    </Card>
  )
}

function VerificationRow({
  v,
  disc,
  reprocesses,
  discs,
  canReprocess,
  open,
}: {
  v: VerificationApi
  disc?: DiscApi
  reprocesses: ReprocessApi[]
  discs: Map<string, DiscApi>
  canReprocess: boolean
  open: (d: Dialog) => void
}) {
  const reverted = v.revertedAt !== null
  return (
    <li className="rounded-xl bg-brand-50 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={reverted ? 'text-ink-3 line-through' : ''}>
          <b>{discTag(disc)}</b> · {v.pieces} pieza(s) · {v.milledOn ? `fresado el ${fdate(v.milledOn)}` : 'fecha de fresado no registrada'}
        </span>
        <span className="flex items-center gap-2">
          {v.areaWarning && (
            <Badge tone="warn">
              <TriangleAlert className="mr-1 inline h-3 w-3" />
              Disco de otra área
            </Badge>
          )}
          {reverted ? (
            <Reverted reason={v.revertReason} />
          ) : (
            <>
              {canReprocess && (
                <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => open({ kind: 'reprocess', v })} aria-label={`Reproceso de ${discTag(disc)}`}>
                  Reproceso
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={Undo2} onClick={() => open({ kind: 'revert-verification', v })} aria-label={`Revertir ${discTag(disc)}`}>
                Revertir
              </Button>
            </>
          )}
        </span>
      </div>
      <p className="text-xs text-ink-3">
        Registrado el {fdatetime(v.verifiedAt)}
        {v.notes && ` · ${v.notes}`}
      </p>
      {reprocesses.length > 0 && (
        <ul className="mt-2 space-y-1 border-l-2 border-warn pl-3 text-xs">
          {reprocesses.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className={r.revertedAt ? 'text-ink-3 line-through' : ''}>
                Reproceso con <b>{discTag(discs.get(r.discId))}</b> · {r.pieces} pieza(s) · {r.reason} · {fdatetime(r.createdAt)}
              </span>
              {r.revertedAt ? (
                <Reverted reason={r.revertReason} />
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Undo2}
                  onClick={() => open({ kind: 'revert-reprocess', r })}
                  aria-label={`Revertir reproceso ${r.reason}`}
                >
                  Revertir
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
