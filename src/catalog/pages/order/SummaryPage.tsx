import { useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { SubmitButton } from '../../components/fields'
import { useSubmit } from '../../components/useSubmit'
import { asksScanUse, cartTotal, caseProblem, needsCase, needsPatientId, nextStep, type CaseMethod, type OrderLine, type ScanUse } from '../../domain/cart'
import { findPatientProblems, labelOf, PAYMENT_METHODS, PRIORITIES } from '../../domain/details'
import { money, type CatalogProduct } from '../../domain/products'
import { chargesOf, describe, extrasOf } from '../../domain/questions'
import { PATHS, stepPath } from '../../router'
import { useSession } from '../../session/SessionProvider'
import { ResendConfirmation } from '../ResendConfirmation'
import { OrderFrame } from './OrderFrame'
import { Total } from './Total'
import type { useSendOrder } from './useSendOrder'

interface SummaryPageProps {
  lines: OrderLine[]
  products: CatalogProduct[]
  sending: Pick<ReturnType<typeof useSendOrder>, 'progress' | 'error' | 'send'>
}

const CASE_TITLES: Record<CaseMethod, string> = {
  DIGITAL: 'Envías archivos STL',
  PHYSICAL: 'Envías el modelo físico',
  BOTH: 'Envías archivos STL y modelo físico',
  NONE: 'Sin STL ni modelo',
}
const SCAN_USE: Record<ScanUse, string> = { DESIGN: 'Los STL son para diseño.', MILLING: 'Los STL son para fresado.' }
const CASE_WARNINGS = {
  USE: 'Falta decir si tus STL son para diseño o para fresado.',
  METHOD: 'Falta elegir cómo llega tu caso.',
  SCANS: 'Falta subir tus archivos STL.',
}

/** Todo lo que va a pedir, para revisarlo antes de enviarlo. */
export function SummaryPage({ lines, products, sending }: SummaryPageProps) {
  const { cart, files, hasScans, remove } = useCart()
  const extras = extrasOf(products)
  const pending = nextStep(cart, lines, hasScans)
  const withCase = needsCase(lines)
  const caseWarning = caseProblem(cart, lines, hasScans)
  const { details } = cart
  const withPatient = Object.keys(findPatientProblems(details, needsPatientId(lines))).length === 0
  const allAnswered = lines.every((line) => !line.product || line.ready)
  if (sending.progress) {
    return (
      <OrderFrame eyebrow="Tu pedido" title="Estamos enviando tu pedido" back={{ href: PATHS.summary, label: 'Resumen' }}>
        <p className="notice" role="status">
          {sending.progress} No cierres esta página.
        </p>
      </OrderFrame>
    )
  }
  return (
    <OrderFrame eyebrow="Tu pedido" title="Revisa tu pedido" back={{ href: PATHS.details, label: 'Anterior' }}>
      <section className="box">
        <h2>Paciente</h2>
        {withPatient ? <p>{details.patientName}</p> : <p className="err">Faltan los datos del paciente.</p>}
        <p className="acts">
          <a href={PATHS.patient}>{withPatient ? 'Cambiar' : 'Responder'}</a>
        </p>
      </section>
      <ul className="lines">
        {lines.map(({ id, product, answers, ready }) =>
          product ? (
            <li key={id} className="box">
              <h2>{product.name}</h2>
              {ready ? (
                <>
                  <dl>
                    {describe(product, answers, extras).map((row) => (
                      <div key={row.label}>
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <ul className="charges">
                    {chargesOf(product, answers, extras).map((c) => (
                      <li key={c.productId}>
                        <span>{c.productId === product.id ? 'Valor' : c.name}</span>
                        <span>{c.unitPrice === null ? 'A cotizar' : `${c.units} × ${money(c.unitPrice)} = ${money(c.units * c.unitPrice)}`}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="err">Falta responder este procedimiento.</p>
              )}
              <p className="acts">
                <a href={PATHS.procedure(id)}>{ready ? 'Cambiar' : 'Responder'}</a>
                <button type="button" className="quiet" aria-label={`Quitar ${product.name}`} onClick={() => remove(id)}>
                  Quitar
                </button>
              </p>
            </li>
          ) : null,
        )}
      </ul>
      {withCase && (
        <section className="box">
          <h2>{cart.caseMethod ? CASE_TITLES[cart.caseMethod] : 'Tu caso'}</h2>
          {asksScanUse(cart, lines) && cart.scanUse && <p>{SCAN_USE[cart.scanUse]}</p>}
          {caseWarning && <p className="err">{CASE_WARNINGS[caseWarning]}</p>}
          {files.length > 0 && (
            <ul className="bullets">
              {files.map(({ id, file }) => (
                <li key={id}>{file.name}</li>
              ))}
            </ul>
          )}
          <p className="acts">
            <a href={PATHS.case}>Cambiar</a>
          </p>
        </section>
      )}
      {pending.page === 'summary' && (
        <section className="box">
          <h2>Últimos datos</h2>
          <dl>
            <div>
              <dt>Prioridad</dt>
              <dd>{labelOf(PRIORITIES, details.priority)}</dd>
            </div>
            <div>
              <dt>Forma de pago</dt>
              <dd>{labelOf(PAYMENT_METHODS, details.paymentMethod)}</dd>
            </div>
            {details.observations.trim() && (
              <div>
                <dt>Observaciones</dt>
                <dd>{details.observations}</dd>
              </div>
            )}
          </dl>
          <p className="acts">
            <a href={PATHS.details}>Cambiar</a>
          </p>
        </section>
      )}
      {/* Con algo sin responder, la suma diría menos de lo que cuesta. */}
      {allAnswered && <Total {...cartTotal(lines, products, details.priority)} />}
      <div className="bottom">
        {sending.error && (
          <p className="notice bad" role="alert">
            {sending.error}
          </p>
        )}
        {pending.page === 'summary' ? (
          <SendForm onSend={() => void sending.send(lines, products)} />
        ) : (
          <a className="btn" href={stepPath(pending)}>
            Responder lo que falta
          </a>
        )}
      </div>
    </OrderFrame>
  )
}

/** Aceptar y enviar. Sin el correo confirmado no se puede: primero lo confirma. */
function SendForm({ onSend }: { onSend: () => void }) {
  const { profile, service, setProfile } = useSession()
  const [accepted, setAccepted] = useState(false)
  const [missing, setMissing] = useState(false)
  const check = useSubmit()
  const [stillPending, setStillPending] = useState(false)
  const refresh = async () => {
    const fresh = await service.profile()
    setProfile(fresh)
    setStillPending(!fresh.emailVerified)
  }
  if (!profile) return null
  if (!profile.emailVerified) {
    return (
      <>
        <ResendConfirmation email={profile.email} />
        {(check.error || stillPending) && (
          <p className="err" role="alert">
            {check.error ?? 'Todavía no aparece confirmado. Abre el enlace que te llegó al correo.'}
          </p>
        )}
        <button type="button" className="btn" disabled={check.busy} onClick={() => void check.run(refresh)}>
          Ya lo confirmé
        </button>
      </>
    )
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setMissing(!accepted)
        if (accepted) onSend()
      }}
    >
      <label className="agree" data-invalid={missing ? true : undefined}>
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => {
            setAccepted(e.target.checked)
            setMissing(false)
          }}
        />
        <span>Confirmo que la información es correcta y autorizo a VANTIA a validarla.</span>
      </label>
      {missing && (
        <p className="err" role="alert">
          Marca la casilla para poder enviar tu pedido.
        </p>
      )}
      <SubmitButton busy={false}>Enviar pedido</SubmitButton>
    </form>
  )
}
