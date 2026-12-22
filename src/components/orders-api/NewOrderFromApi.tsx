// ===== Nueva orden a mano, contra el servidor =====
// Para las órdenes que no llegan por la hoja (las de clínica, P9d). Camila elige el área; los procedimientos nacen
// autorizados y lo que esté para cotizar se marca luego en la ficha. Al crearla se abre su ficha.
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { ClientPicker } from '../clients-api'
import { ColorPicker } from './ColorPicker'
import { ProcedurePicker } from './ProcedurePicker'
import type { ClientTypeApi } from '../../domain/clientsApi'
import { AREA_LABEL, PRIORITY_LABEL, type OrderAreaApi, type OrderPriorityApi } from '../../domain/orderListApi'
import {
  createOrderBody,
  emptyOrderDraft,
  emptyProcedureDraft,
  totalPieces,
  type OrderDraft,
  type OrderErrors,
  type ProcedureDraft,
} from '../../domain/manualOrderApi'
import { useClientsQuery } from '../../services/queries/clients'
import { useCreateOrder } from '../../services/queries/orders'

const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }))
const AREA_OPTIONS = options(AREA_LABEL)
const PRIORITY_OPTIONS = options(PRIORITY_LABEL)

/** Una fila de procedimiento: cuál es, piezas, dientes y color, con su número para nombrar los campos. */
function ProcedureRow({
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

export function NewOrderFromApi({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [d, setD] = useState<OrderDraft>(emptyOrderDraft)
  const [errors, setErrors] = useState<OrderErrors>({})
  const create = useCreateOrder()
  const clientType = useClientsQuery().data?.find((c) => c.id === d.clientId)?.type
  const set =
    <K extends keyof OrderDraft>(k: K) =>
    (v: OrderDraft[K]) =>
      setD((current) => ({ ...current, [k]: v }))
  const setProcedure = (i: number, p: ProcedureDraft) => set('procedures')(d.procedures.map((x, j) => (j === i ? p : x)))
  const total = totalPieces(d.procedures)
  const save = () => {
    const r = createOrderBody(d)
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok) return
    create.mutate(r.body, {
      onSuccess: (order) => {
        toast({ tone: 'ok', title: `Orden ${order.number} creada`, body: 'Sus procedimientos quedan autorizados; marca en la ficha lo que esté para cotizar.' })
        onClose()
        go('/ordenes/' + order.id)
      },
    })
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Nueva orden"
      subtitle="Para las órdenes que no llegan por la hoja, como las de clínica."
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={create.isPending}>
            Crear orden
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {create.isError && <Alert tone="bad">{errorMessage(create.error)}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Número de orden" error={errors.number} required>
            <input
              ref={focusOnMount}
              aria-label="Número de orden"
              className="input"
              value={d.number}
              onChange={(e) => set('number')(e.target.value)}
              placeholder="00026"
            />
          </Field>
          <Field label="Área" error={errors.area} required hint="Laboratorio o clínica: decide en qué área cuenta la orden.">
            <Select aria-label="Área" value={d.area} onChange={(v) => set('area')(v as OrderAreaApi)} placeholder="Elegir…" options={AREA_OPTIONS} />
          </Field>
          <Field label="Prioridad">
            <Select aria-label="Prioridad" value={d.priority} onChange={(v) => set('priority')(v as OrderPriorityApi)} options={PRIORITY_OPTIONS} />
          </Field>
        </div>
        <ClientPicker value={d.clientId} onChange={set('clientId')} error={errors.clientId} />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Procedimientos</p>
            <span className="text-xs text-ink-3">{total === 1 ? '1 pieza en total' : `${total} piezas en total`}</span>
          </div>
          {errors.procedures && <Alert tone="bad">{errors.procedures}</Alert>}
          {d.procedures.map((p, i) => (
            <ProcedureRow
              key={i}
              i={i}
              p={p}
              clientType={clientType}
              errors={errors}
              onChange={(next) => setProcedure(i, next)}
              onRemove={d.procedures.length > 1 ? () => set('procedures')(d.procedures.filter((_, j) => j !== i)) : undefined}
            />
          ))}
          <Button size="sm" icon={Plus} onClick={() => set('procedures')([...d.procedures, emptyProcedureDraft()])}>
            Agregar procedimiento
          </Button>
        </div>
      </div>
    </Modal>
  )
}
