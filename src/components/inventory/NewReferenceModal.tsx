import { useEffect, useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Modal } from '../ui'
import { ReferenceFields } from '../ReferenceFields'
import { referenceFull, referenceName } from '../../domain/inventory'
import { uid } from '../../domain/labels'

export function NewReferenceModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>({})
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setD({ material: '', brand: '', type: '', diameter: s.catalogs.diameters[0]?.id ?? '', thickness: '', color: '', code: '', active: true })
      setErr('')
    }
  }, [open]) // eslint-disable-line
  const save = () => {
    if (['material', 'brand', 'type', 'diameter', 'thickness', 'color'].some((k) => !d[k]))
      return setErr('Completa material, marca, tipo, diámetro, altura y color.')
    const dup = s.catalogs.references.find((r) => ['material', 'brand', 'type', 'diameter', 'thickness', 'color'].every((k) => (r as any)[k] === d[k]))
    if (dup) {
      toast({ tone: 'info', title: 'La referencia ya existía', body: referenceFull(s, dup.id) })
      onCreated(dup.id)
      return
    }
    const id = uid('ref_').toLowerCase()
    act.upsertCatalog('references', {
      ...d,
      id,
      code: d.code?.trim() || undefined,
      minStock: d.minStock === '' || d.minStock === undefined ? undefined : +d.minStock,
      name: referenceName(s.catalogs, d),
    })
    toast({ tone: 'ok', title: 'Referencia creada', body: referenceName(s.catalogs, d) })
    onCreated(id)
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva referencia de disco"
      subtitle="Se crea sin salir del ingreso"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Crear referencia
          </Button>
        </>
      }
    >
      {err && (
        <div className="mb-3">
          <Alert tone="bad">{err}</Alert>
        </div>
      )}
      {open && <ReferenceFields d={d} setD={setD} />}
    </Modal>
  )
}
