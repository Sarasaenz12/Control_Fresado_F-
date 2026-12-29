import { useState } from 'react'
import { useSubmit } from '../../components/useSubmit'
import type { MyWork } from '../../domain/myOrders'
import { money } from '../../domain/products'
import type { OrdersService, QuoteAnswer as Answer } from '../../services/ordersService'

interface QuoteAnswerProps {
  orderId: string
  work: MyWork & { quote: NonNullable<MyWork['quote']> }
  service: OrdersService
  onChange: () => void
}

/** Aceptar o no una cotización. No aceptarla se confirma: ese trabajo no se hace. */
export function QuoteAnswer({ orderId, work, service, onChange }: QuoteAnswerProps) {
  const { amount } = work.quote
  const [refusing, setRefusing] = useState(false)
  const { busy, error, run } = useSubmit()
  const answer = (value: Answer) =>
    void run(async () => {
      await service.answerQuote(orderId, work.id, { answer: value, amount })
      onChange()
    })
  const started = work.state !== 'RECEIVED'
  return (
    <div className="quote" role="group" aria-label={`Cotización de ${work.workType}`}>
      <p className="attention">{refusing ? 'Si no la aceptas, VANTIA no hace este trabajo.' : `VANTIA lo cotizó en ${money(amount)}. ¿Lo aceptas?`}</p>
      <div className="answers">
        {refusing ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => answer('REJECTED')}>
              Sí, no lo hagan
            </button>
            <button type="button" className="btn alt" disabled={busy} onClick={() => setRefusing(false)}>
              Volver
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => answer('ACCEPTED')}>
              {busy ? 'Un momento…' : 'Acepto el valor'}
            </button>
            {!started && (
              <button type="button" className="btn alt" disabled={busy} onClick={() => setRefusing(true)}>
                No lo acepto
              </button>
            )}
          </>
        )}
      </div>
      {started && <p>Ya lo estamos haciendo. Si no estás de acuerdo con el valor, escríbele a VANTIA.</p>}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
