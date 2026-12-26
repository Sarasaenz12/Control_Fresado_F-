// ===== Revertir una verificación o un reproceso, con su motivo =====
import { useState } from 'react'
import type { UseMutationResult } from '@tanstack/react-query'
import { Alert, Button, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { reasonError } from '../../domain/verificationApi'
import { useRevertReprocess, useRevertVerification } from '../../services/queries/verification'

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

export function RevertVerificationModal({ orderId, id, title, onClose }: { orderId: string; id: string; title: string; onClose: () => void }) {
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

export function RevertReprocessModal({ orderId, id, title, onClose }: { orderId: string; id: string; title: string; onClose: () => void }) {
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

export const Reverted = ({ reason }: { reason: string | null }) => <span className="text-xs text-ink-3">Revertido: {reason}</span>
