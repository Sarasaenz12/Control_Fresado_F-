import { useEffect, useState } from 'react'
import type { MillingRecord } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal } from '../ui'
import { procName } from '../domain'
import { fdatetime } from '../../domain/labels'
import { DiscPicker } from '../disc-picker'
import { validateRecordCorrection } from '../../domain/corrections'

/** Corregir un fresado: cantidad, disco y fecha, con motivo; conserva los valores anteriores. */
export function CorrectRecordModal({ record, onClose }: { record: MillingRecord | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [qty, setQty] = useState('')
  const [disc, setDisc] = useState('')
  const [milledAt, setMilledAt] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  useEffect(() => {
    if (record) {
      setQty(String(record.qty))
      setDisc(record.discId)
      setMilledAt(record.milledAt ?? '')
      setReason('')
      setErr({})
    }
  }, [record])
  if (!record) return null
  const save = () => {
    const e = validateRecordCorrection(s, record, { qty, disc, milledAt, reason })
    const q = +qty
    setErr(e)
    if (Object.keys(e).length) return
    act.correctRecord(record.id, { qty: q, discId: disc, milledAt: milledAt || undefined }, reason.trim())
    toast({ tone: 'ok', title: 'Registro corregido', body: 'Se conservaron los valores anteriores en el historial y se actualizaron los indicadores.' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Corregir registro de fresado"
      subtitle={`${record.orderId ? 'Orden ' + record.orderId : 'Registro histórico'} · ${procName(s, record.procedure)} · registrado ${fdatetime(record.registeredAt)}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Guardar corrección
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Alert tone="info">Las correcciones conservan los valores anteriores. Se permite corregir registros de órdenes completas.</Alert>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cantidad fresada" error={err.qty}>
            <input type="number" min={1} inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Fecha real de fresado">
            <input type="date" className="input" value={milledAt} onChange={(e) => setMilledAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Disco" error={err.disc}>
          <DiscPicker value={disc} onChange={setDisc} />
        </Field>
        <Field label="Motivo de la corrección" error={err.reason} required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: Se digitó ZR-00125 pero el trabajo se fresó en ZR-00132."
          />
        </Field>
      </div>
    </Modal>
  )
}
