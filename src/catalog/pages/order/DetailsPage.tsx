import { useEffect, useRef, useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { needsCase, type OrderLine } from '../../domain/cart'
import { findDetailProblems, PAYMENT_METHODS, PRIORITIES } from '../../domain/details'
import { go, PATHS } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Choices, Question } from './Question'

/** Qué tan rápido lo quiere y cómo lo paga. */
export function DetailsPage({ lines }: { lines: OrderLine[] }) {
  const { cart, setDetails } = useCart()
  const { details } = cart
  const [submitted, setSubmitted] = useState(false)
  const questions = useRef<HTMLDivElement>(null)
  const problems = findDetailProblems(details)
  const shown = submitted ? problems : {}

  useEffect(() => {
    if (submitted) questions.current?.querySelector('[data-invalid]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [submitted])

  const next = () => {
    if (Object.keys(problems).length === 0) return go(PATHS.summary)
    setSubmitted(false)
    requestAnimationFrame(() => setSubmitted(true))
  }
  return (
    <OrderFrame eyebrow="Últimos datos" title="Ya casi terminas" back={{ href: needsCase(lines) ? PATHS.case : PATHS.cart, label: 'Anterior' }}>
      <div ref={questions}>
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
