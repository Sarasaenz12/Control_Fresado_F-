// ===== Configuración › Referencias de disco, desde el servidor =====
// Una referencia combina material, marca, tipo y color (de los catálogos) con diámetro y altura; el servidor arma su
// nombre (`98×18 A2`). Creada, su identidad no cambia: solo se editan el stock mínimo propio y el código.
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Field, Modal, Select } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import {
  emptyReferenceDraft,
  referenceCreateBody,
  referenceDraftFrom,
  referenceUpdateBody,
  type CatalogKindApi,
  type ReferenceDraft,
  type ReferenceField,
} from '../../domain/catalogsApi'
import { useAllReferencesQuery, useCatalogQuery, useCreateReference, useUpdateReference } from '../../services/queries/catalogs'
import type { ReferenceOption } from '../../services/queries/inventory'
import { OptionRow } from './OptionRow'

const detail = (r: ReferenceOption) =>
  [r.material, r.brand, r.discType, r.code && 'código ' + r.code, r.minStock === null ? 'sin mínimo propio' : 'mínimo ' + r.minStock]
    .filter(Boolean)
    .join(' · ')

export function ReferencesFromApi() {
  const { toast } = useApp()
  const query = useAllReferencesQuery()
  const update = useUpdateReference()
  // `null` = cerrado; `'new'` = nueva; una referencia = editar esa.
  const [edit, setEdit] = useState<ReferenceOption | 'new' | null>(null)
  const toggle = (r: ReferenceOption, active: boolean) =>
    update.mutate(
      { id: r.id, active },
      {
        onSuccess: () => toast({ tone: 'ok', title: active ? 'Referencia activada' : 'Referencia desactivada' }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo cambiar', body: errorMessage(e) }),
      },
    )
  return (
    <Card
      title="Referencias de discos"
      subtitle="Material, marca, tipo, diámetro, altura y color. El nombre lo genera el sistema."
      action={
        <Button size="sm" variant="primary" icon={Plus} onClick={() => setEdit('new')}>
          Agregar
        </Button>
      }
      pad={false}
    >
      <QueryState query={query} loadingLabel="Cargando referencias…" emptyTitle="Sin referencias" emptyBody="Agrega la primera con «Agregar».">
        {(refs) => (
          <div className="divide-y divide-line/70">
            {refs.map((r) => (
              <OptionRow key={r.id} title={r.name} detail={detail(r)} active={r.active} onToggle={(v) => toggle(r, v)} onEdit={() => setEdit(r)} />
            ))}
          </div>
        )}
      </QueryState>
      {edit && <ReferenceModal reference={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </Card>
  )
}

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

function ReferenceModal({ reference, onClose }: { reference: ReferenceOption | null; onClose: () => void }) {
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
      if (r.ok) create.mutate(r.body, done)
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
