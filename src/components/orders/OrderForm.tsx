import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { AppState, AuthStatus, Order, PaymentStatus } from '../../models/types'
import { Button, Field, Select } from '../ui'
import { AUTH_LABEL, PAY_LABEL, nowIso } from '../../domain/labels'
import { newDraftLine, buildOrderFromDraft, validateOrderDraft, type DraftLine, type OrderDraft } from '../../domain/orderForm'

export function OrderForm({
  s,
  initial,
  onSubmit,
  submitLabel,
  lockedId,
  onCancel,
}: {
  s: AppState
  initial?: Partial<OrderDraft>
  onSubmit: (o: Order) => void
  submitLabel: string
  lockedId?: boolean
  onCancel?: () => void
}) {
  const [id, setId] = useState(initial?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? nowIso().slice(0, 10))
  const [patient, setPatient] = useState(initial?.patientName ?? '')
  const [client, setClient] = useState(initial?.client ?? '')
  const [payment, setPayment] = useState<PaymentStatus>(initial?.payment ?? 'pagada')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines?.length ? initial.lines : [newDraftLine()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const setLine = (i: number, p: Partial<DraftLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)))

  const submit = () => {
    const draft: OrderDraft = { id, date, patientName: patient, client, payment, notes, lines }
    const e = validateOrderDraft(s, draft, !!lockedId)
    setErrors(e)
    if (Object.keys(e).length) return
    onSubmit(buildOrderFromDraft(s, draft, nowIso().slice(11)))
  }
  const procs = s.catalogs.procedures.filter((p) => p.active)
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Número de orden" error={errors.id} required>
          <input
            disabled={lockedId}
            value={id}
            onChange={(e) => setId(e.target.value.replace(/\D/g, '').slice(0, 5))}
            inputMode="numeric"
            className="input"
            placeholder="00042"
          />
        </Field>
        <Field label="Fecha de la orden" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <Field label="Paciente" error={errors.patient} hint="Escribe el nombre; si ya existe se reutiliza." required>
          <input list="patients-list" value={patient} onChange={(e) => setPatient(e.target.value)} className="input" placeholder="Nombre del paciente" />
          <datalist id="patients-list">
            {s.patients.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </Field>
        <Field label="Cliente o doctor" error={errors.client} required>
          <Select
            value={client}
            onChange={setClient}
            placeholder="Seleccionar…"
            options={s.clients.map((c) => ({ value: c.id, label: `${c.name} · ${c.clinic}` }))}
          />
        </Field>
        <Field label="Estado de pago" hint="Independiente del estado de verificación.">
          <Select
            value={payment}
            onChange={(v) => setPayment(v as PaymentStatus)}
            options={Object.entries(PAY_LABEL).map(([value, label]) => ({ value, label }))}
          />
        </Field>
        <Field label="Observaciones">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Opcional" />
        </Field>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Procedimientos</p>
          <Button size="sm" icon={Plus} onClick={() => setLines([...lines, newDraftLine()])}>
            Agregar
          </Button>
        </div>
        <div className="space-y-2">
          {lines.map((l, i) => {
            const proc = s.catalogs.procedures.find((p) => p.id === l.procedure)
            return (
              <div key={l.id} className="rounded-xl border border-line p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <Field label="Procedimiento" error={errors['p' + i]} className="col-span-2">
                    <Select
                      value={l.procedure}
                      onChange={(v) => setLine(i, { procedure: v, material: '' })}
                      placeholder="Seleccionar…"
                      options={procs.map((p) => ({ value: p.id, label: p.name + (p.requiresMilling ? '' : ' (sin fresado)') }))}
                    />
                  </Field>
                  <Field label="Solicitadas" error={errors['r' + i]}>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={l.requested}
                      onChange={(e) => setLine(i, { requested: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Autorización">
                    <Select
                      value={l.authStatus}
                      onChange={(v) => setLine(i, { authStatus: v as AuthStatus })}
                      options={Object.entries(AUTH_LABEL).map(([value, label]) => ({ value, label }))}
                    />
                  </Field>
                  <Field label="Autorizadas" error={errors['a' + i]}>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      disabled={l.authStatus !== 'autorizado'}
                      value={l.authStatus === 'autorizado' ? l.authorized : '0'}
                      onChange={(e) => setLine(i, { authorized: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Material">
                    <Select
                      value={l.material}
                      onChange={(v) => setLine(i, { material: v })}
                      placeholder={proc?.defaultMaterial ? 'Por defecto' : 'No indicado'}
                      options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
                    />
                  </Field>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    value={l.teeth}
                    onChange={(e) => setLine(i, { teeth: e.target.value })}
                    className="input h-9 flex-1"
                    placeholder="Piezas dentales (opcional), ej. 14, 15"
                  />
                  {lines.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => setLines(lines.filter((_, j) => j !== i))}
                      aria-label="Quitar procedimiento"
                    />
                  )}
                </div>
                {proc && !proc.requiresMilling && (
                  <p className="mt-2 text-xs text-ink-3">Este procedimiento no requiere fresado: no generará asignación de discos ni discrepancias.</p>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        {onCancel && <Button onClick={onCancel}>Cancelar</Button>}
        <Button variant="primary" onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
