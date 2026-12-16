import { useEffect, useState } from 'react'
import type { CatalogKey } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select, Toggle } from '../ui'
import { uid } from '../../domain/labels'
import { referenceName } from '../../domain/inventory'
import { ReferenceFields } from '../ReferenceFields'
import { focusOnMount } from '../focus'
import { parseMinStock, validateCatalogName, validateReference } from '../../domain/catalogAdmin'

/** Crear o editar una opción del catálogo; las referencias se arman con sus seis características. */
export function CatalogModal({ item, catKey, onClose }: { item: any | null; catKey: CatalogKey; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>(item)
  const [err, setErr] = useState('')
  useEffect(() => {
    setD(item)
    setErr('')
  }, [item])
  if (!item || !d) return null
  const isNew = !item.id
  const save = () => {
    if (catKey === 'references') {
      const refError = validateReference(s, d)
      if (refError) {
        setErr(refError)
        return
      }
      const id = d.id || uid('ref_').toLowerCase()
      const parsed = parseMinStock(d.minStock)
      if (!parsed.ok) {
        setErr('El stock mínimo debe ser un número entero igual o mayor que 0.')
        return
      }
      const ms = parsed.value
      act.upsertCatalog('references', { ...d, id, code: d.code?.trim() || undefined, minStock: ms, name: referenceName(s.catalogs, d) })
      toast({ tone: 'ok', title: isNew ? 'Referencia creada' : 'Referencia actualizada' })
      onClose()
      return
    }
    const checked = validateCatalogName(s, catKey, d)
    if ('error' in checked) {
      setErr(checked.error)
      return
    }
    const { name } = checked
    act.upsertCatalog(catKey, { ...d, name, id: d.id || uid(catKey.slice(0, 3) + '_').toLowerCase() })
    toast({ tone: 'ok', title: isNew ? 'Opción creada' : 'Opción actualizada' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nueva opción' : 'Editar opción'}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {catKey === 'references' ? (
          err && <Alert tone="bad">{err}</Alert>
        ) : (
          <Field label="Nombre" error={err}>
            <input ref={focusOnMount} className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </Field>
        )}
        {catKey === 'references' && <ReferenceFields d={d} setD={setD} />}
        {(catKey === 'diameters' || catKey === 'thicknesses') && (
          <Field label="Medida en milímetros" hint="Se usa para generar el nombre de las referencias (98×18).">
            <input
              type="number"
              min={1}
              className="input"
              value={d.mm ?? ''}
              onChange={(e) => setD({ ...d, mm: e.target.value ? +e.target.value : undefined })}
            />
          </Field>
        )}
        {catKey === 'procedures' && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-line p-3">
              <div>
                <p className="text-sm font-semibold">Requiere fresado</p>
                <p className="text-xs text-ink-3">Si no lo requiere, no genera asignación de discos ni discrepancias.</p>
              </div>
              <Toggle checked={!!d.requiresMilling} onChange={(v) => setD({ ...d, requiresMilling: v })} />
            </div>
            {d.requiresMilling && (
              <Field label="Material por defecto">
                <Select
                  value={d.defaultMaterial ?? ''}
                  onChange={(v) => setD({ ...d, defaultMaterial: v || undefined })}
                  placeholder="Ninguno"
                  options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
                />
              </Field>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
