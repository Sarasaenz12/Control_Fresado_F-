// ===== Campos de lo que pide el cliente: los mismos al crear la orden y al editarla =====
import { Field, Select } from '../ui'
import { CHOSEN_METHOD_OPTIONS, needsConsent, type ChosenMethodApi, type RequestDraft } from '../../domain/requestApi'

interface Props {
  d: RequestDraft
  onChange: (d: RequestDraft) => void
  /** Lo que ya estaba guardado: con el mismo paciente no se vuelve a pedir la autorización. */
  saved?: RequestDraft
  error?: string | null
}

export function RequestFields({ d, onChange, saved, error }: Props) {
  const set = (change: Partial<RequestDraft>) => onChange({ ...d, ...change })
  // Al escribir otro paciente la casilla se vuelve a marcar: la autorización es de cada uno.
  const setPatient = (change: Partial<RequestDraft>) => set({ ...change, consent: false })
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paciente">
          <input
            aria-label="Paciente"
            className="input"
            maxLength={120}
            autoComplete="off"
            value={d.patientName}
            onChange={(e) => setPatient({ patientName: e.target.value })}
          />
        </Field>
        <Field label="Identificación del paciente">
          <input
            aria-label="Identificación del paciente"
            className="input"
            maxLength={40}
            autoComplete="off"
            value={d.patientIdentification}
            onChange={(e) => setPatient({ patientIdentification: e.target.value })}
          />
        </Field>
      </div>
      {needsConsent(d, saved) && (
        <div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={d.consent} onChange={(e) => set({ consent: e.target.checked })} />
            <span>El doctor confirmó que tiene la autorización del paciente para compartir sus datos.</span>
          </label>
          {error && (
            <p role="alert" className="mt-1 text-xs text-bad">
              {error}
            </p>
          )}
        </div>
      )}
      <Field label="Medio de pago" hint="El que eligió el cliente. Los abonos se anotan en Pagos.">
        <Select
          aria-label="Medio de pago"
          value={d.paymentMethod}
          onChange={(v) => set({ paymentMethod: v as ChosenMethodApi | '' })}
          placeholder="Sin definir"
          options={CHOSEN_METHOD_OPTIONS}
        />
      </Field>
      <Field label="Observaciones para el laboratorio" hint="También las lee el técnico: no escribas aquí el nombre del paciente.">
        <textarea
          aria-label="Observaciones para el laboratorio"
          className="input h-auto py-2"
          rows={3}
          maxLength={2000}
          value={d.observations}
          onChange={(e) => set({ observations: e.target.value })}
        />
      </Field>
    </div>
  )
}
