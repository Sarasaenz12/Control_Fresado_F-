import { useEffect, useState } from 'react'
import type { DiscrepancyType } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { procName } from '../domain'
import { DISC_TYPE_LABEL } from '../../domain/labels'
import { validQty } from '../../domain/rules'
import { discrepancyLines, validateManualDiscrepancy } from '../../domain/corrections'

/** Registrar a mano una discrepancia de información en un procedimiento autorizado. */
export function ManualDiscrepancyModal({ open, onClose, orderId }: { open: boolean; onClose: () => void; orderId: string }) {
  const { s, act, toast } = useApp()
  const o = s.orders.find((x) => x.id === orderId)
  const [lineId, setLineId] = useState('')
  const [type, setType] = useState<DiscrepancyType>('informacion')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setLineId('')
      setNotes('')
      setErr('')
      setType('informacion')
    }
  }, [open])
  if (!o) return null
  const lines = discrepancyLines(s, o)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar discrepancia"
      subtitle={`Orden ${o.id}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="danger"
            onClick={() => {
              const l = o.lines.find((x) => x.id === lineId)
              const error = validateManualDiscrepancy(l, notes)
              if (error || !l) {
                setErr(error ?? '')
                return
              }
              act.addManualDiscrepancy({ orderId: o.id, lineId: l.id, type, notes: notes.trim(), authorized: l.authorized, milled: validQty(s, l) })
              toast({ tone: 'warn', title: 'Discrepancia registrada', body: 'La orden queda pendiente de resolución.' })
              onClose()
            }}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Field label="Procedimiento">
          <Select
            value={lineId}
            onChange={setLineId}
            placeholder="Seleccionar…"
            options={lines.map((l) => ({ value: l.id, label: `${procName(s, l.procedure)} · ${l.authorized} autorizadas` }))}
          />
        </Field>
        <Field label="Tipo">
          <Select
            value={type}
            onChange={(v) => setType(v as DiscrepancyType)}
            options={[
              { value: 'informacion', label: DISC_TYPE_LABEL.informacion },
              { value: 'manual', label: DISC_TYPE_LABEL.manual },
            ]}
          />
        </Field>
        <Field label="Descripción" required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej.: El color del disco no coincide con el solicitado."
          />
        </Field>
        <p className="text-xs text-ink-3">Las discrepancias de cantidad se detectan automáticamente al verificar.</p>
      </div>
    </Modal>
  )
}
