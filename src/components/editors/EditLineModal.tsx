import { useEffect, useState } from 'react'
import type { OrderLine } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { procName } from '../domain'
import { AUTH_LABEL } from '../../domain/labels'
import { lineEditPayload, validateLineEdit } from '../../domain/corrections'

/** Editar cantidades, autorización, material y observaciones de un procedimiento, con motivo. */
export function EditLineModal({ orderId, line, onClose }: { orderId: string; line: OrderLine | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<OrderLine | null>(line)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    setD(line)
    setReason('')
    setErr('')
  }, [line])
  if (!line || !d) return null
  return (
    <Modal
      open
      onClose={onClose}
      title="Editar procedimiento"
      subtitle={`Orden ${orderId} · ${procName(s, line.procedure)}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => {
              const error = validateLineEdit(d, reason)
              if (error) {
                setErr(error)
                return
              }
              act.updateLine(orderId, lineEditPayload(d), reason.trim())
              toast({ tone: 'ok', title: 'Procedimiento actualizado' })
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Alert tone="warn">Los cambios de autorización normalmente llegan desde Google Sheets. Usa esta edición solo para correcciones justificadas.</Alert>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Solicitadas">
            <input type="number" min={1} className="input" value={d.requested} onChange={(e) => setD({ ...d, requested: +e.target.value })} />
          </Field>
          <Field label="Autorizadas">
            <input
              type="number"
              min={0}
              className="input"
              value={d.authorized}
              disabled={d.authStatus !== 'autorizado'}
              onChange={(e) => setD({ ...d, authorized: +e.target.value })}
            />
          </Field>
          <Field label="Autorización">
            <Select
              value={d.authStatus}
              onChange={(v) => setD({ ...d, authStatus: v as OrderLine['authStatus'] })}
              options={Object.entries(AUTH_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <Field label="Material">
            <Select
              value={d.material ?? ''}
              onChange={(v) => setD({ ...d, material: v || undefined })}
              placeholder="No indicado"
              options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
            />
          </Field>
        </div>
        <Field label="Observaciones">
          <input className="input" value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value || undefined })} />
        </Field>
        <Field label="Motivo de la modificación" required>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
