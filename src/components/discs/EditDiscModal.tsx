import React, { useState } from 'react'
import type { Disc } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, ConfirmDialog, Field, Modal, Select } from '../ui'

export function EditDiscModal({ open, disc, onClose, onSave }: { open: boolean; disc: Disc; onClose: () => void; onSave: (d: Disc, reason: string) => void }) {
  const { s } = useApp()
  const [d, setD] = useState(disc)
  const [confirm, setConfirm] = useState(false)
  React.useEffect(() => {
    if (open) setD(disc)
  }, [open, disc])
  const c = s.catalogs
  const opt = (l: { id: string; name: string }[]) => l.map((x) => ({ value: x.id, label: x.name }))
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Editar disco ${disc.number ?? ''}`.trim()}
      subtitle="El número se cambia con «Corregir número»"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={() => setConfirm(true)}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Material">
          <Select value={d.material} onChange={(v) => setD({ ...d, material: v })} options={opt(c.materials)} />
        </Field>
        <Field label="Marca">
          <Select value={d.brand} onChange={(v) => setD({ ...d, brand: v })} options={opt(c.brands)} />
        </Field>
        <Field label="Color">
          <Select value={d.color} onChange={(v) => setD({ ...d, color: v })} options={opt(c.colors)} />
        </Field>
        <Field label="Altura">
          <Select value={d.thickness} onChange={(v) => setD({ ...d, thickness: v })} options={opt(c.thicknesses)} />
        </Field>
        <Field label="Área">
          <Select value={d.area} onChange={(v) => setD({ ...d, area: v })} options={opt(c.areas)} />
        </Field>
        <Field label="Observaciones">
          <input className="input" value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value || undefined })} />
        </Field>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        requireReason
        title="Confirmar cambios del disco"
        body="Los cambios afectan a las estadísticas de todos los trabajos de este disco."
        onConfirm={(r) => {
          onSave(d, r)
          onClose()
        }}
      />
    </Modal>
  )
}
