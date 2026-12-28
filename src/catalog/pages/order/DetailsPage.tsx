import { useEffect, useRef, useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { TextField } from '../../components/fields'
import { needsCase, needsPatientId, type OrderLine } from '../../domain/cart'
import { findDetailProblems, PAYMENT_METHODS, PRIORITIES } from '../../domain/details'
import { go, PATHS } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Choices, Question } from './Question'

/** Para quién es, qué tan rápido y cómo se paga. */
export function DetailsPage({ lines }: { lines: OrderLine[] }) {
  const { cart, setDetails } = useCart()
  const { details } = cart
  const [submitted, setSubmitted] = useState(false)
  const questions = useRef<HTMLDivElement>(null)
  const withId = needsPatientId(lines)
  const problems = findDetailProblems(details, withId)
  const shown = submitted ? problems : {}

  useEffect(() => {
    if (submitted) questions.current?.querySelector('[data-invalid], [aria-invalid]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [submitted])

  const next = () => {
    if (Object.keys(problems).length === 0) return go(PATHS.summary)
    setSubmitted(false)
    requestAnimationFrame(() => setSubmitted(true))
  }
  return (
    <OrderFrame eyebrow="Últimos datos" title="Ya casi terminas" back={{ href: needsCase(lines) ? PATHS.case : PATHS.cart, label: 'Anterior' }}>
      <div ref={questions}>
        <Question title="¿Para qué paciente es?" help="Solo lo ve la recepción de VANTIA. No sale en la factura ni en los correos.">
          <TextField
            label="Nombre y apellido del paciente"
            autoComplete="off"
            maxLength={120}
            value={details.patientName}
            error={shown.patientName}
            onChange={(patientName) => setDetails({ patientName })}
          />
          {withId && (
            <TextField
              label="Número de identificación del paciente"
              autoComplete="off"
              maxLength={40}
              value={details.patientId}
              error={shown.patientId}
              onChange={(patientId) => setDetails({ patientId })}
            />
          )}
          <label className="agree" data-invalid={shown.patientConsent ? true : undefined}>
            <input type="checkbox" checked={details.patientConsent} onChange={(e) => setDetails({ patientConsent: e.target.checked })} />
            <span>Tengo la autorización del paciente para compartir sus datos con VANTIA.</span>
          </label>
          {shown.patientConsent && (
            <p className="err" role="alert">
              {shown.patientConsent}
            </p>
          )}
        </Question>
        <Question title="¿Qué tan rápido lo quieres?" error={shown.priority}>
          <Choices label="Prioridad" options={PRIORITIES} value={details.priority} onChange={(priority) => setDetails({ priority })} />
        </Question>
        <Question title="¿Cómo vas a pagar?" error={shown.paymentMethod}>
          <Choices label="Forma de pago" options={PAYMENT_METHODS} value={details.paymentMethod} onChange={(paymentMethod) => setDetails({ paymentMethod })} />
        </Question>
        <Question title="Observaciones clínicas o técnicas" help="Opcional: oclusión, espacio, antagonista, ajustes. No escribas aquí el nombre del paciente.">
          <textarea
            aria-label="Observaciones"
            rows={4}
            maxLength={1900}
            value={details.observations}
            onChange={(e) => setDetails({ observations: e.target.value })}
          />
        </Question>
      </div>
      <div className="bottom">
        {submitted && Object.keys(problems).length > 0 && <p className="err">Falta responder lo que está marcado en rojo.</p>}
        <button type="button" className="btn" onClick={next}>
          Revisar mi pedido
        </button>
      </div>
    </OrderFrame>
  )
}
