import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { STATE_LABEL, reopenReasonError, type BoardCardApi, type ProductionStateApi } from '../../domain/productionBoardApi'
import { useMoveProcedure } from '../../services/queries/production'

/** Reabrir una Entregada (solo Camila): pide el motivo, que queda en el historial, y la devuelve a Lista. */
export function ReopenWorkModal({
  card,
  to,
  onClose,
}: {
  card: Pick<BoardCardApi, 'orderId' | 'orderNumber' | 'procedureId' | 'workType'>
  to: ProductionStateApi
  onClose: () => void
}) {
  const { toast } = useApp()
  const move = useMoveProcedure()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    const invalid = reopenReasonError(reason)
    setError(invalid)
    if (invalid) return
    move.mutate(
      { orderId: card.orderId, procedureId: card.procedureId, state: to, reason: reason.trim() },
      { onSuccess: () => (toast({ tone: 'ok', title: `Orden ${card.orderNumber} · ${card.workType}: reabierta en ${STATE_LABEL[to]}` }), onClose()) },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Reabrir orden ${card.orderNumber}`}
      subtitle={`${card.workType} vuelve a ${STATE_LABEL[to]}. El motivo queda en el historial.`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={move.isPending}>
            Reabrir orden
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {move.isError && <Alert tone="bad">{errorMessage(move.error)}</Alert>}
        <Field label="Motivo" error={error ?? undefined} required>
          <textarea aria-label="Motivo" className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
