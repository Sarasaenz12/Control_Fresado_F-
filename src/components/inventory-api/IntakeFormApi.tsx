// ===== Registrar ingreso de discos contra el servidor =====
// Valida al instante con las mismas reglas del backend (`domain/intakeDraft`); el servidor sigue siendo la autoridad.
import { useState } from 'react'
import { PackagePlus, Plus, Trash2 } from 'lucide-react'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { errorMessage } from '../QueryState'
import { emptyIntake, intakeErrors, intakeRequest, intakeUnits, MAX_QUANTITY_PER_LINE, type IntakeDraft, type IntakeLine } from '../../domain/intakeDraft'
import { ATTACHMENT_ACCEPT, attachmentError } from '../../domain/intakeAttachmentApi'
import { today } from '../../domain/labels'
import { useCreateIntake, useReferencesQuery, useSuppliersQuery, type IntakeView } from '../../services/queries/inventory'

interface Props {
  open: boolean
  onClose: () => void
  /** Ingreso creado en el servidor; `attachmentProblem` si su factura no se pudo subir. */
  onDone: (intake: IntakeView, attachmentProblem?: string) => void
  initialRef?: string
}

/** El formulario se monta de nuevo cada vez que se abre, así arranca siempre limpio. */
export function IntakeFormApi(props: Props) {
  return props.open ? <IntakeForm {...props} /> : null
}

function IntakeForm({ onClose, onDone, initialRef }: Props) {
  const [d, setD] = useState<IntakeDraft>(() => emptyIntake(today(), initialRef))
  const [tried, setTried] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const fileError = file ? attachmentError(file) : null
  const references = useReferencesQuery()
  const suppliers = useSuppliersQuery()
  const create = useCreateIntake()
  const errors = tried ? intakeErrors(d, today()) : {}
  const units = intakeUnits(d.lines)
  const setLine = (i: number, p: Partial<IntakeLine>) => setD({ ...d, lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) })
  const refOptions = (references.data ?? []).filter((r) => r.active).map((r) => ({ value: r.id, label: `${r.name} · ${r.material} · ${r.brand}` }))

  const save = () => {
    setTried(true)
    if (Object.keys(intakeErrors(d, today())).length || fileError) return
    create.mutate(
      { body: intakeRequest(d), file },
      { onSuccess: (r) => onDone(r.intake, r.attachmentError === undefined ? undefined : errorMessage(r.attachmentError)) },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar ingreso de discos nuevos"
      subtitle="Uno o varios discos de una o varias referencias en una misma factura de compra"
      size="xl"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={PackagePlus} onClick={save} loading={create.isPending} disabled={!units || create.isPending}>
            {create.isPending ? 'Registrando…' : `Registrar ${units} disco${units === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fecha de compra" required error={errors.date}>
            <input type="date" className="input" value={d.date} max={today()} onChange={(e) => setD({ ...d, date: e.target.value })} />
          </Field>
          <Field label="Número de factura" required error={errors.invoiceNumber}>
            <input
              className="input"
              value={d.invoiceNumber}
              onChange={(e) => setD({ ...d, invoiceNumber: e.target.value })}
              placeholder="Ej.: MASTERDENT 5317"
            />
          </Field>
          <Field label="Proveedor" required error={errors.supplier} hint="Si es nuevo, se agrega al catálogo.">
            <input className="input" list="api-suppliers" value={d.supplier} onChange={(e) => setD({ ...d, supplier: e.target.value })} />
            <datalist id="api-suppliers">
              {(suppliers.data ?? [])
                .filter((x) => x.active)
                .map((x) => (
                  <option key={x.id} value={x.name} />
                ))}
            </datalist>
          </Field>
        </div>
        <Field label="Archivo de la factura" error={fileError ?? undefined} hint="Opcional. PDF, PNG o JPG de hasta 5 MB; también se puede adjuntar después.">
          <input
            type="file"
            className="input py-2.5 file:mr-3 file:border-0 file:bg-transparent file:p-0 file:font-semibold"
            accept={ATTACHMENT_ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Referencias recibidas</p>
            <span className="text-xs text-ink-3">
              {d.lines.length} referencia(s) · {units} discos
            </span>
          </div>
          {references.isError && <Alert tone="bad">{errorMessage(references.error)}</Alert>}
          <div className="space-y-2">
            {d.lines.map((l, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-3">
                <Field label={`Referencia ${i + 1}`} className="min-w-[220px] flex-1" error={errors[`lines.${i}.referenceId`]}>
                  <Select
                    value={l.referenceId}
                    onChange={(v) => setLine(i, { referenceId: v })}
                    placeholder={references.isPending ? 'Cargando referencias…' : 'Selecciona la referencia…'}
                    options={refOptions}
                  />
                </Field>
                <Field label="Cantidad" className="w-32" error={errors[`lines.${i}.quantity`]}>
                  <input
                    type="number"
                    min={1}
                    max={MAX_QUANTITY_PER_LINE}
                    inputMode="numeric"
                    aria-label={`Cantidad de la referencia ${i + 1}`}
                    className="input text-center font-semibold"
                    value={l.quantity || ''}
                    onChange={(e) => setLine(i, { quantity: Number(e.target.value) })}
                  />
                </Field>
                {d.lines.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Quitar la referencia ${i + 1}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 hover:bg-bad-bg hover:text-bad"
                    onClick={() => setD({ ...d, lines: d.lines.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {errors.lines && <p className="mt-2 text-xs text-bad">{errors.lines}</p>}
          <Button size="sm" className="mt-2" icon={Plus} onClick={() => setD({ ...d, lines: [...d.lines, { referenceId: '', quantity: 1 }] })}>
            Agregar otra referencia
          </Button>
        </div>
        {create.isError && <Alert tone="bad">{errorMessage(create.error)}</Alert>}
      </div>
    </Modal>
  )
}
