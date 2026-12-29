import { useEffect, useRef, useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { TextField } from '../../components/fields'
import { needsPatientId, stepAfter, type OrderLine } from '../../domain/cart'
import { findPatientProblems } from '../../domain/details'
import { go, PATHS, stepPath } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Question } from './Question'

/** Lo primero del pedido: para qué paciente es. */
export function PatientPage({ lines }: { lines: OrderLine[] }) {
  const { cart, hasScans, setDetails } = useCart()
  const { details } = cart
  const [submitted, setSubmitted] = useState(false)
  const questions = useRef<HTMLDivElement>(null)
  const withId = needsPatientId(lines)
  const problems = findPatientProblems(details, withId)
  const shown = submitted ? problems : {}

  useEffect(() => {
    if (submitted) questions.current?.querySelector('[data-invalid], [aria-invalid]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [submitted])

  const next = () => {
    if (Object.keys(problems).length === 0) return go(stepPath(stepAfter({ page: 'patient' }, cart, lines, hasScans)))
    setSubmitted(false)
    requestAnimationFrame(() => setSubmitted(true))
  }
  return (
    <OrderFrame eyebrow="Tu pedido" title="Empecemos por el paciente" back={{ href: PATHS.cart, label: 'Carrito' }}>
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
      </div>
      <div className="bottom">
        <button type="button" className="btn" onClick={next}>
          Continuar
        </button>
      </div>
    </OrderFrame>
  )
}
