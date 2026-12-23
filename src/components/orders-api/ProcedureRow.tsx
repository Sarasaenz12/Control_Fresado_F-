// ===== Campos de un procedimiento =====
// Los mismos al crear la orden y al cambiarla después: producto del catálogo del cliente, piezas, dientes y color.
import { Trash2 } from 'lucide-react'
import { Button, Field } from '../ui'
import { ColorPicker } from './ColorPicker'
import { ProcedurePicker } from './ProcedurePicker'
import type { ClientTypeApi } from '../../domain/clientsApi'
import type { OrderErrors, ProcedureDraft } from '../../domain/manualOrderApi'

/** Una fila de procedimiento: cuál es, piezas, dientes y color, con su número para nombrar los campos. */
export function ProcedureRow({
  i,
  p,
  clientType,
  errors,
  onChange,
  onRemove,
}: {
  i: number
  p: ProcedureDraft
  clientType?: ClientTypeApi
  errors: OrderErrors
  onChange: (p: ProcedureDraft) => void
  onRemove?: () => void
}) {
  const n = i + 1
  const input = (field: keyof ProcedureDraft, label: string, className: string, type = 'text') => (
    <Field label={label} error={errors[`procedures.${i}.${field}`]} className={className}>
      <input
        aria-label={`${label} ${n}`}
        className="input"
        type={type}
        min={1}
        value={p[field]}
        onChange={(e) => onChange({ ...p, [field]: e.target.value })}
      />
    </Field>
  )
  return (
    <div className="grid grid-cols-6 items-start gap-2 rounded-xl border border-line p-3 sm:grid-cols-12">
      <div className="col-span-6 sm:col-span-12">
        <span className="label">Procedimiento</span>
        <ProcedurePicker
          label={`Procedimiento ${n}`}
          value={p.workType}
          onChange={(workType) => onChange({ ...p, workType })}
          clientType={clientType}
          error={errors[`procedures.${i}.workType`]}
        />
      </div>
      {input('pieces', 'Piezas', 'col-span-2 sm:col-span-3', 'number')}
      {input('teeth', 'Dientes', 'col-span-2 sm:col-span-4')}
      <div className="col-span-2 sm:col-span-4">
        <span className="label">Color</span>
        <ColorPicker label={`Color ${n}`} value={p.color} onChange={(color) => onChange({ ...p, color })} error={errors[`procedures.${i}.color`]} />
      </div>
      {onRemove && (
        <div className="col-span-6 flex justify-end sm:col-span-1 sm:pt-6">
          <Button size="sm" variant="ghost" icon={Trash2} onClick={onRemove} aria-label={`Quitar procedimiento ${n}`} />
        </div>
      )}
    </div>
  )
}
