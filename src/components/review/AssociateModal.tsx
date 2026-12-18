import { useEffect, useState } from 'react'
import type { ReviewDoc } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Button, Field, Modal, Select } from '../ui'
import { patientName, procName } from '../domain'
import { associateOptions } from '../../domain/reviewDocs'

/** Asociar el documento a una orden existente; sus procedimientos no se modifican. */
export function AssociateModal({ open, onClose, doc, suggested }: { open: boolean; onClose: () => void; doc: ReviewDoc; suggested?: string }) {
  const { s, act, toast } = useApp()
  const [orderId, setOrderId] = useState(suggested ?? '')
  useEffect(() => {
    if (open) setOrderId(suggested ?? '')
  }, [open, suggested])
  const o = s.orders.find((x) => x.id === orderId)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asociar a orden existente"
      subtitle="El documento se conservará como documento original de la orden"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!o}
            onClick={() => {
              act.resolveReview(doc.id, 'asociado', { orderId })
              toast({ tone: 'ok', title: `Documento asociado a la orden ${orderId}` })
              onClose()
              go('/ordenes/' + orderId + '?tab=documentos')
            }}
          >
            Asociar
          </Button>
        </>
      }
    >
      <Field label="Orden">
        <Select value={orderId} onChange={setOrderId} placeholder="Seleccionar orden…" options={associateOptions(s)} />
      </Field>
      {o && (
        <div className="mt-3 rounded-xl bg-canvas p-3 text-sm">
          <p className="font-semibold">{patientName(s, o.patient)}</p>
          <p className="text-ink-2">{o.lines.map((l) => `${l.requested} × ${procName(s, l.procedure)}`).join(' · ')}</p>
          <p className="mt-1 text-xs text-ink-3">
            Los procedimientos de la orden no se modifican. Si el documento indica cantidades distintas, edítalas desde el detalle de la orden indicando el
            motivo.
          </p>
        </div>
      )}
    </Modal>
  )
}
