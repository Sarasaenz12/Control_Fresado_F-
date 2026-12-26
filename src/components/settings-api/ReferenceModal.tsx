// ===== Crear o editar una referencia de disco =====
// Se usa en Configuración y donde haga falta una referencia que aún no existe.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { errorMessage } from '../QueryState'
import {
  emptyReferenceDraft,
  referenceCreateBody,
  referenceDraftFrom,
  referenceUpdateBody,
  type CatalogKindApi,
  type ReferenceDraft,
  type ReferenceField,
} from '../../domain/catalogsApi'
import { useCatalogQuery, useCreateReference, useUpdateReference } from '../../services/queries/catalogs'
import type { ReferenceOption } from '../../services/queries/inventory'

const CHARACTERISTICS: { field: ReferenceField; kind: CatalogKindApi; label: string }[] = [
  { field: 'materialId', kind: 'materials', label: 'Material' },
  { field: 'brandId', kind: 'brands', label: 'Marca' },
  { field: 'discTypeId', kind: 'disc-types', label: 'Tipo de disco' },
  { field: 'colorId', kind: 'colors', label: 'Color' },
]

/** Selector de una característica: solo las opciones activas del catálogo. */
function CharacteristicSelect({
  kind,
  label,
  value,
  error,
  onChange,
}: {
  kind: CatalogKindApi
  label: string
  value: string
  error?: string
  onChange: (v: string) => void
}) {
  const options = (useCatalogQuery(kind).data ?? []).filter((o) => o.active)
  return (
    <Field label={label} error={error} required>
      <Select aria-label={label} value={value} onChange={onChange} placeholder="Elegir…" options={options.map((o) => ({ value: o.id, label: o.name }))} />
    </Field>
  )
}

/** Crear una referencia o, si se pasa una, editar su mínimo y su código. */
export function ReferenceModal({
  reference,
  onClose,
  onCreated,
}: {
  reference: ReferenceOption | null
  onClose: () => void
  onCreated?: (r: ReferenceOption) => void
}) {
  const { toast } = useApp()
  const [d, setD] = useState<ReferenceDraft>(reference ? referenceDraftFrom(reference) : emptyReferenceDraft())
  const [errors, setErrors] = useState<Partial<Record<ReferenceField, string>>>({})
  const create = useCreateReference()
  const update = useUpdateReference()
  const serverError = create.error ?? update.error
  const set = (field: ReferenceField) => (v: string) => setD({ ...d, [field]: v })
  const input = (field: ReferenceField, label: string, type = 'number') => (
    <Field label={label} error={errors[field]} required={field === 'diameter' || field === 'height'}>
      <input aria-label={label} className="input" type={type} min={0} value={d[field]} onChange={(e) => set(field)(e.target.value)} />
    </Field>
  )
  const save = () => {
    const done = { onSuccess: () => (toast({ tone: 'ok', title: reference ? 'Referencia actualizada' : 'Referencia creada' }), onClose()) }
    if (reference) {
      const r = referenceUpdateBody(d)
      setErrors(r.ok ? {} : r.errors)
      if (r.ok) update.mutate({ id: reference.id, ...r.body }, done)
    } else {
      const r = referenceCreateBody(d)
      setErrors(r.ok ? {} : r.errors)
      if (r.ok) create.mutate(r.body, { onSuccess: (created) => (onCreated?.(created), done.onSuccess()) })
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={reference ? `Editar ${reference.name}` : 'Nueva referencia'}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={create.isPending || update.isPending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {serverError && <Alert tone="bad">{errorMessage(serverError)}</Alert>}
        {!reference && (
          <div className="grid gap-3 sm:grid-cols-2">
            {CHARACTERISTICS.map((c) => (
              <CharacteristicSelect key={c.field} kind={c.kind} label={c.label} value={d[c.field]} error={errors[c.field]} onChange={set(c.field)} />
            ))}
            {input('diameter', 'Diámetro (mm)')}
            {input('height', 'Altura (mm)')}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {input('minStock', 'Stock mínimo propio')}
          {input('code', 'Código (opcional)', 'text')}
        </div>
      </div>
    </Modal>
  )
}
