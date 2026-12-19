// ===== Verificación de fresado y reprocesos de una orden, contra el servidor =====
// Camila confirma por procedimiento cuántas piezas válidas salieron y con qué disco. El servidor calcula lo que falta
// o sobra y el estado de la orden; un disco de otra área se advierte, no se bloquea (P9b). Un reproceso rehace piezas
// de un fresado ya verificado: suma a las físicas, nunca a las válidas. Lo revertido se conserva marcado y deja de
// contar: la corrección es registrar de nuevo.
import { useState } from 'react'
import { ClipboardCheck, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import type { UseMutationResult } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, Field, Modal, Select } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import {
  differenceText,
  discTag,
  LINE_STATUS_LABEL,
  LINE_STATUS_TONE,
  ORDER_VERIFICATION_LABEL,
  ORDER_VERIFICATION_TONE,
  reasonError,
  reprocessErrors,
  suggestedPieces,
  verifiableDiscs,
  type ReprocessDraft,
} from '../../domain/verificationApi'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'
import {
  useRegisterReprocess,
  useReprocessesQuery,
  useRevertReprocess,
  useRevertVerification,
  useVerificationsQuery,
  useVerificationStatusQuery,
  useVerifyProcedure,
  type LineAssessmentApi,
  type ReprocessApi,
  type VerificationApi,
} from '../../services/queries/verification'

const VERIFIABLE = new Set(['PENDING', 'VERIFIED', 'DISCREPANCY'])

type Dialog =
  | { kind: 'verify'; line: LineAssessmentApi }
  | { kind: 'reprocess'; line: LineAssessmentApi; v: VerificationApi }
  | { kind: 'revert-verification'; v: VerificationApi }
  | { kind: 'revert-reprocess'; r: ReprocessApi }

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
                    {VERIFIABLE.has(l.status) && (
                      <Button size="sm" variant="primary" onClick={() => setDialog({ kind: 'verify', line: l })} aria-label={`Verificar ${l.workType}`}>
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
                        canReprocess={VERIFIABLE.has(l.status)}
                        open={(d) => setDialog(d.kind === 'reprocess' ? { ...d, line: l } : d)}
                      />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </QueryState>
      {dialog?.kind === 'verify' && <VerifyModal orderId={orderId} line={dialog.line} discs={discs.data ?? []} onClose={close} />}
      {dialog?.kind === 'reprocess' && <ReprocessModal orderId={orderId} line={dialog.line} v={dialog.v} discs={discs.data ?? []} onClose={close} />}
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

const Reverted = ({ reason }: { reason: string | null }) => <span className="text-xs text-ink-3">Revertido: {reason}</span>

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
  open: (
    d: { kind: 'reprocess'; v: VerificationApi } | { kind: 'revert-verification'; v: VerificationApi } | { kind: 'revert-reprocess'; r: ReprocessApi },
  ) => void
}) {
  const reverted = v.revertedAt !== null
  return (
    <li className="rounded-xl bg-brand-50 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={reverted ? 'text-ink-3 line-through' : ''}>
          <b>{discTag(disc)}</b> · {v.pieces} pieza(s) · {fdatetime(v.verifiedAt)}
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

/** Disco y piezas (y, en un reproceso, el motivo): lo que piden verificar y rehacer. */
function DiscPiecesModal({
  title,
  intro,
  discs,
  pieces,
  withReason,
  mutation,
  save,
  onClose,
}: {
  title: string
  intro: string
  discs: DiscApi[]
  pieces: number
  withReason: boolean
  mutation: Pick<UseMutationResult<unknown, Error, never>, 'isPending' | 'isError' | 'error' | 'reset'>
  save: (d: ReprocessDraft) => void
  onClose: () => void
}) {
  const choices = verifiableDiscs(discs)
  const [draft, setDraft] = useState<ReprocessDraft>({ discId: choices.length === 1 ? choices[0].id : '', pieces: String(pieces), reason: '' })
  const [tried, setTried] = useState(false)
  const all = reprocessErrors(draft)
  const errors = withReason ? all : { ...all, reason: undefined }
  const set = (p: Partial<ReprocessDraft>) => (setDraft((d) => ({ ...d, ...p })), mutation.reset())
  const submit = () => {
    setTried(true)
    if (!Object.values(errors).some(Boolean)) save(draft)
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={mutation.isPending} disabled={mutation.isPending} onClick={submit}>
            Confirmar
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-2">{intro}</p>
      <div className="space-y-3">
        <Field label="Disco" error={tried ? errors.discId : undefined} hint={choices.length ? undefined : 'No hay discos entregados a producción.'}>
          <Select
            value={draft.discId}
            onChange={(discId) => set({ discId })}
            placeholder="Elige el disco"
            options={choices.map((d) => ({ value: d.id, label: `${discTag(d)} · ${d.reference}${d.status === 'RETIRED' ? ' · retirado' : ''}` }))}
          />
        </Field>
        <Field label="Piezas" error={tried ? errors.pieces : undefined}>
          <input className="input" inputMode="numeric" value={draft.pieces} onChange={(e) => set({ pieces: e.target.value })} />
        </Field>
        {withReason && (
          <Field label="Motivo" error={tried ? errors.reason : undefined}>
            <textarea className="input min-h-20" value={draft.reason} onChange={(e) => set({ reason: e.target.value })} />
          </Field>
        )}
      </div>
      {mutation.isError && (
        <div className="mt-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
    </Modal>
  )
}

function VerifyModal({ orderId, line, discs, onClose }: { orderId: string; line: LineAssessmentApi; discs: DiscApi[]; onClose: () => void }) {
  const mutation = useVerifyProcedure()
  return (
    <DiscPiecesModal
      title={`Verificar ${line.workType}`}
      intro={`Pedidas ${line.requested}, válidas hasta ahora ${line.valid}. Cada disco se confirma por separado.`}
      discs={discs}
      pieces={suggestedPieces(line)}
      withReason={false}
      mutation={mutation}
      save={(d) => mutation.mutate({ orderId, procedureId: line.procedureId, discId: d.discId, pieces: +d.pieces }, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}

function ReprocessModal({
  orderId,
  line,
  v,
  discs,
  onClose,
}: {
  orderId: string
  line: LineAssessmentApi
  v: VerificationApi
  discs: DiscApi[]
  onClose: () => void
}) {
  const mutation = useRegisterReprocess()
  return (
    <DiscPiecesModal
      title={`Reproceso de ${line.workType}`}
      intro="Piezas que se volvieron a fresar de este fresado. Suman a las piezas físicas, no a las válidas. Puede ser con otro disco."
      discs={discs}
      pieces={1}
      withReason
      mutation={mutation}
      save={(d) =>
        mutation.mutate(
          { orderId, procedureId: line.procedureId, originalVerificationId: v.id, discId: d.discId, pieces: +d.pieces, reason: d.reason },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    />
  )
}

/** Motivo obligatorio; lo revertido queda marcado y deja de contar. */
function RevertModal({
  title,
  intro,
  mutation,
  save,
  onClose,
}: {
  title: string
  intro: string
  mutation: Pick<UseMutationResult<unknown, Error, never>, 'isPending' | 'isError' | 'error' | 'reset'>
  save: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const error = reasonError(reason)
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="danger" loading={mutation.isPending} disabled={mutation.isPending} onClick={() => (setTried(true), !error && save(reason))}>
            Revertir
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-2">{intro}</p>
      <Field label="Motivo" error={tried ? (error ?? undefined) : undefined}>
        <textarea className="input min-h-20" value={reason} onChange={(e) => (setReason(e.target.value), mutation.reset())} />
      </Field>
      {mutation.isError && (
        <div className="mt-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
    </Modal>
  )
}

function RevertVerificationModal({ orderId, id, title, onClose }: { orderId: string; id: string; title: string; onClose: () => void }) {
  const mutation = useRevertVerification()
  return (
    <RevertModal
      title={title}
      intro="La verificación queda marcada y deja de contar. Si tiene reprocesos, también se revierten. Para corregir, confirma de nuevo."
      mutation={mutation}
      save={(reason) => mutation.mutate({ orderId, id, reason }, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}

function RevertReprocessModal({ orderId, id, title, onClose }: { orderId: string; id: string; title: string; onClose: () => void }) {
  const mutation = useRevertReprocess()
  return (
    <RevertModal
      title={title}
      intro="El reproceso queda marcado y deja de contar en las piezas físicas."
      mutation={mutation}
      save={(reason) => mutation.mutate({ orderId, id, reason }, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}
