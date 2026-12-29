// ===== Campos de un procedimiento =====
// Los mismos al crear la orden y al cambiarla después: producto del catálogo del cliente, piezas, dientes, color y lo demás
// que se pregunta de ese producto.
import { Trash2 } from 'lucide-react'
import { Button, Field } from '../ui'
import { ColorPicker } from './ColorPicker'
import { ProcedurePicker } from './ProcedurePicker'
import { WorkAnswerFields } from './WorkAnswerFields'
import type { ClientTypeApi } from '../../domain/clientsApi'
import { withTeeth, type OrderErrors, type ProcedureDraft } from '../../domain/manualOrderApi'
import { questionsFor } from '../../domain/orderCatalog'
import { workPriceText, type WorkPriceApi } from '../../domain/orderPriceApi'
import { useOrderCatalog } from '../../services/queries/orderCatalog'

/** Una fila de procedimiento: cuál es, piezas, dientes y color, con su número para nombrar los campos. */
export function ProcedureRow({
  i,
  p,
  clientType,
  errors,
  price,
  onChange,
  onRemove,
}: {
  i: number
  p: ProcedureDraft
  clientType?: ClientTypeApi
  errors: OrderErrors
  /** Lo que costará con el catálogo de hoy. */
  price?: WorkPriceApi | null
  onChange: (p: ProcedureDraft) => void
  onRemove?: () => void
}) {
  const n = i + 1
  const questions = questionsFor(useOrderCatalog(clientType).catalog, p.workType)
  const input = (field: 'pieces' | 'teeth', label: string, className: string, type = 'text') => (
    <Field label={label} error={errors[`procedures.${i}.${field}`]} className={className}>
      <input
        aria-label={`${label} ${n}`}
        className="input"
        type={type}
        min={1}
        value={p[field]}
        onChange={(e) => onChange(field === 'teeth' ? withTeeth(p, e.target.value, questions) : { ...p, pieces: e.target.value })}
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
      <WorkAnswerFields n={n} p={p} questions={questions} notesError={errors[`procedures.${i}.notes`]} onChange={onChange} />
      {price && <p className="col-span-6 text-right text-sm font-medium sm:order-last sm:col-span-12">{workPriceText(price)}</p>}
      {onRemove && (
        <div className="col-span-6 flex justify-end sm:col-span-1 sm:pt-6">
          <Button size="sm" variant="ghost" icon={Trash2} onClick={onRemove} aria-label={`Quitar procedimiento ${n}`} />
        </div>
      )}
    </div>
  )
}
