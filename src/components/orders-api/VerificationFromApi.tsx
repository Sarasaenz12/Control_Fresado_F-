// ===== Verificación de fresado de una orden, contra el servidor =====
// Camila confirma por procedimiento cuántas piezas válidas salieron y con qué disco. El servidor calcula lo que falta
// o sobra y el estado de la orden; un disco de otra área se advierte, no se bloquea (P9b). Lo revertido se conserva
// marcado y deja de contar: la corrección es confirmar de nuevo.
import { useState } from 'react'
import { ClipboardCheck, TriangleAlert, Undo2 } from 'lucide-react'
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
  revertReasonError,
  suggestedPieces,
  verifiableDiscs,
  verifyErrors,
} from '../../domain/verificationApi'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'
import {
  useRevertVerification,
  useVerificationsQuery,
  useVerificationStatusQuery,
  useVerifyProcedure,
  type LineAssessmentApi,
  type VerificationApi,
} from '../../services/queries/verification'

const VERIFIABLE = new Set(['PENDING', 'VERIFIED', 'DISCREPANCY'])

export function VerificationFromApi({ orderId }: { orderId: string }) {
  const status = useVerificationStatusQuery(orderId)
  const list = useVerificationsQuery(orderId)
  const discs = useDiscsQuery({})
  const byId = new Map((discs.data ?? []).map((d) => [d.id, d]))
  const [verifying, setVerifying] = useState<LineAssessmentApi | null>(null)
  const [reverting, setReverting] = useState<VerificationApi | null>(null)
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
            {s.lines.map((l) => {
              const own = (list.data ?? []).filter((v) => v.procedureId === l.procedureId)
              return (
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
                        <Button size="sm" variant="primary" onClick={() => setVerifying(l)} aria-label={`Verificar ${l.workType}`}>
                          Verificar
                        </Button>
                      )}
                    </div>
                  </div>
                  {own.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {own.map((v) => (
                        <VerificationRow key={v.id} v={v} disc={byId.get(v.discId)} onRevert={() => setReverting(v)} />
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </QueryState>
      {verifying && <VerifyModal orderId={orderId} line={verifying} discs={discs.data ?? []} onClose={() => setVerifying(null)} />}
      {reverting && <RevertModal orderId={orderId} v={reverting} disc={byId.get(reverting.discId)} onClose={() => setReverting(null)} />}
    </Card>
  )
}

function VerificationRow({ v, disc, onRevert }: { v: VerificationApi; disc?: DiscApi; onRevert: () => void }) {
  const reverted = v.revertedAt !== null
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-50 px-3 py-2">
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
          <span className="text-xs text-ink-3">Revertida: {v.revertReason}</span>
        ) : (
          <Button size="sm" variant="ghost" icon={Undo2} onClick={onRevert} aria-label={`Revertir ${discTag(disc)}`}>
            Revertir
          </Button>
        )}
      </span>
    </li>
  )
}

function VerifyModal({ orderId, line, discs, onClose }: { orderId: string; line: LineAssessmentApi; discs: DiscApi[]; onClose: () => void }) {
  const choices = verifiableDiscs(discs)
  const [draft, setDraft] = useState({ discId: choices.length === 1 ? choices[0].id : '', pieces: String(suggestedPieces(line)) })
  const [tried, setTried] = useState(false)
  const mutation = useVerifyProcedure()
  const errors = verifyErrors(draft)
  const set = (p: Partial<typeof draft>) => (setDraft((d) => ({ ...d, ...p })), mutation.reset())
  const save = () => {
    setTried(true)
    if (!Object.keys(errors).length)
      mutation.mutate({ orderId, procedureId: line.procedureId, discId: draft.discId, pieces: +draft.pieces }, { onSuccess: onClose })
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Verificar ${line.workType}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={mutation.isPending} disabled={mutation.isPending} onClick={save}>
            Confirmar
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-2">
        Pedidas {line.requested}, válidas hasta ahora {line.valid}. Cada disco se confirma por separado.
      </p>
      <div className="space-y-3">
        <Field label="Disco" error={tried ? errors.discId : undefined} hint={choices.length ? undefined : 'No hay discos entregados a producción.'}>
          <Select
            value={draft.discId}
            onChange={(discId) => set({ discId })}
            placeholder="Elige el disco"
            options={choices.map((d) => ({ value: d.id, label: `${discTag(d)} · ${d.reference}${d.status === 'RETIRED' ? ' · retirado' : ''}` }))}
          />
        </Field>
        <Field label="Piezas válidas" error={tried ? errors.pieces : undefined}>
          <input className="input" inputMode="numeric" value={draft.pieces} onChange={(e) => set({ pieces: e.target.value })} />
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

function RevertModal({ orderId, v, disc, onClose }: { orderId: string; v: VerificationApi; disc?: DiscApi; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const mutation = useRevertVerification()
  const error = revertReasonError(reason)
  return (
    <Modal
      open
      onClose={onClose}
      title={`Revertir ${discTag(disc)} · ${v.pieces} pieza(s)`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            disabled={mutation.isPending}
            onClick={() => (setTried(true), !error && mutation.mutate({ orderId, id: v.id, reason }, { onSuccess: onClose }))}
          >
            Revertir
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-2">
        La verificación queda marcada y deja de contar. Si tiene reprocesos, también se revierten. Para corregir, confirma de nuevo.
      </p>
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
