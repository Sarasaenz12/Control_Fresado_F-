import { useEffect, useState } from 'react'
import { PencilLine } from 'lucide-react'
import type { InventoryMovement } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Segmented, Select } from '../ui'
import { MOVE_LABEL, referenceFull } from '../../domain/inventory'
import { fdate, fdatetime, today } from '../../domain/labels'
import { opt } from './shared'

// ---------- Corregir movimiento ----------
export function CorrectMovementModal({ movement, onClose }: { movement: InventoryMovement | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>({})
  const [why, setWhy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (movement) {
      setD({
        date: movement.date,
        recipient: movement.recipient ?? '',
        area: movement.area ?? '',
        notes: movement.notes ?? '',
        status: movement.toStatus,
        reason: movement.reason ?? '',
        supplier: movement.supplier ?? '',
      })
      setWhy('')
      setErr('')
    }
  }, [movement])
  if (!movement) return null
  const t = movement.type
  const save = () => {
    const ch: any = { date: d.date, notes: d.notes || undefined }
    if (t === 'entrega') {
      ch.recipient = d.recipient
      ch.area = d.area
    }
    if (t === 'devolucion') {
      ch.status = d.status
      ch.reason = d.reason || undefined
    }
    if (t === 'ingreso') ch.supplier = d.supplier
    const r = act.correctMovement(movement.id, ch, why)
    if (r.error) return setErr(r.error)
    toast({ tone: 'ok', title: 'Movimiento corregido', body: 'Se conservó el valor anterior en el historial de auditoría.' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Corregir ${MOVE_LABEL[t].toLowerCase()}`}
      subtitle={`${fdate(movement.date)} · ${movement.qty} disco(s) · ${movement.reference ? referenceFull(s, movement.reference) : ''}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={PencilLine} onClick={save}>
            Guardar corrección
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Alert tone="info">
          La corrección actualiza los discos, las existencias y los indicadores, pero conserva el valor anterior y la justificación en el historial.
        </Alert>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t === 'devolucion' ? 'Fecha final' : t === 'entrega' ? 'Fecha de entrega' : t === 'ingreso' ? 'Fecha de ingreso' : 'Fecha'}>
            <input type="date" className="input" value={d.date ?? ''} max={today()} onChange={(e) => setD({ ...d, date: e.target.value })} />
          </Field>
          {t === 'ingreso' && (
            <Field label="Proveedor">
              <Select value={d.supplier} onChange={(v) => setD({ ...d, supplier: v })} placeholder="Sin proveedor" options={opt(s.catalogs.suppliers)} />
            </Field>
          )}
          {t === 'entrega' && (
            <Field label="Persona que recibió">
              <input className="input" value={d.recipient} onChange={(e) => setD({ ...d, recipient: e.target.value })} />
            </Field>
          )}
          {t === 'entrega' && (
            <Field label="Área">
              <Select value={d.area} onChange={(v) => setD({ ...d, area: v })} options={opt(s.catalogs.areas)} />
            </Field>
          )}
          {t === 'devolucion' && d.status === 'eliminado' && (
            <Field label="Estado final">
              <Segmented
                value={d.status}
                onChange={(v) => setD({ ...d, status: v })}
                options={[
                  { value: 'retirado', label: 'Retirado' },
                  { value: 'eliminado', label: 'Eliminado' },
                ]}
              />
            </Field>
          )}
          {t === 'devolucion' && (
            <Field label="Motivo de retiro">
              <Select value={d.reason} onChange={(v) => setD({ ...d, reason: v })} placeholder="Sin motivo" options={opt(s.catalogs.retireReasons)} />
            </Field>
          )}
          <Field label="Observaciones" className="sm:col-span-2">
            <input className="input" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
          </Field>
        </div>
        <Field label="Justificación de la corrección" required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Ej.: La entrega fue el lunes, no el martes."
          />
        </Field>
        {movement.corrections?.length ? (
          <div className="rounded-xl bg-canvas p-3 text-xs">
            <p className="mb-1 font-semibold">Correcciones anteriores</p>
            {movement.corrections.map((c, i) => (
              <p key={i} className="text-ink-2">
                {fdatetime(c.at)} · {c.reason}
              </p>
            ))}
          </div>
        ) : null}
        {err && <Alert tone="bad">{err}</Alert>}
      </div>
    </Modal>
  )
}
