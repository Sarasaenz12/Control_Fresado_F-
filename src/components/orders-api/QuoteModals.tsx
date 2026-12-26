// ===== Cotizar un trabajo =====
// Camila y Leidy escriben el valor y anotan lo que respondió el cliente: Vantia todavía no le escribe.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { formatPrice, parsePrice } from '../../domain/productsApi'
import { QUOTE_ANSWER_OPTIONS, quoteAnswerBody, quoteValueBody, type QuoteAnswerApi, type QuoteStatusApi, type QuoteValueErrors } from '../../domain/quoteApi'
import { useAnswerQuote, useSetQuote, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

interface QuoteModalProps {
  o: OrderApi
  work: ProcedureApi
  onClose: () => void
}

export function QuoteValueModal({ o, work, onClose, status }: QuoteModalProps & { status: QuoteStatusApi }) {
  const { toast } = useApp()
  const { units, unitPrice } = work.price
  const [value, setValue] = useState(status !== 'NEEDS_VALUE' && unitPrice !== null ? formatPrice(unitPrice).slice(1) : '')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<QuoteValueErrors>({})
  const mutation = useSetQuote()
  const written = parsePrice(value)
  const save = () => {
    const r = quoteValueBody(value, reason, status)
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok) return
    mutation.mutate(
      { id: o.id, procedureId: work.id, body: r.body },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Cotización guardada: ${work.workType}` })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={status === 'NEEDS_VALUE' ? 'Cotizar trabajo' : 'Cambiar el valor de la cotización'}
      subtitle={`${work.workType} · orden ${o.number}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar valor
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        {status === 'ACCEPTED' && (
          <Alert tone="warn">Este valor ya se había aceptado: al cambiarlo vuelve a esperar respuesta. Si el trabajo ya empezó, no se detiene.</Alert>
        )}
        <Field label="Valor por unidad, en pesos" error={errors.unitPrice} required>
          <input
            aria-label="Valor por unidad, en pesos"
            className="input"
            inputMode="numeric"
            placeholder="900.000"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        {written !== null && (
          <p>
            {units} × {formatPrice(written)} = <b>{formatPrice(units * written)}</b>
            {o.priority === 'PRIME' && ', más el recargo Prime'}
          </p>
        )}
        {status === 'ACCEPTED' && (
          <Field label="Motivo del cambio" error={errors.reason} required>
            <input aria-label="Motivo del cambio" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
      </div>
    </Modal>
  )
}

export function QuoteAnswerModal({ o, work, onClose }: QuoteModalProps) {
  const { toast } = useApp()
  const [answer, setAnswer] = useState<QuoteAnswerApi | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const mutation = useAnswerQuote()
  const save = () => {
    if (!answer) return
    const r = quoteAnswerBody(answer, reason)
    setError(r.ok ? undefined : r.error)
    if (!r.ok) return
    mutation.mutate(
      { id: o.id, procedureId: work.id, body: r.body },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Respuesta guardada: ${work.workType}` })
          onClose()
        },
      },
    )
  }
  const { units, unitPrice } = work.price
  return (
    <Modal
      open
      onClose={onClose}
      title="Respuesta de la cotización"
      subtitle={`${work.workType} · ${formatPrice(units * (unitPrice ?? 0))} · orden ${o.number}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} disabled={!answer} loading={mutation.isPending}>
            Guardar respuesta
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <fieldset className="space-y-2">
          <legend className="sr-only">Respuesta</legend>
          {QUOTE_ANSWER_OPTIONS.map((x) => (
            <label key={x.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
              <input type="radio" name="quote-answer" aria-label={x.label} className="mt-1" checked={answer === x.value} onChange={() => setAnswer(x.value)} />
              <span>
                <b>{x.label}</b>
                <span className="block text-ink-3">{x.help}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {answer === 'APPROVED' && (
          <Field label="Motivo" error={error} required>
            <input aria-label="Motivo" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
      </div>
    </Modal>
  )
}
