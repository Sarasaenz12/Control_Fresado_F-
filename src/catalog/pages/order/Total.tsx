import { PRIME_PERCENT } from '../../domain/details'
import { money } from '../../domain/products'

/** `toQuote`: hay algo que VANTIA todavía tiene que cotizar. */
export function Total({ total, toQuote, prime }: { total: number; toQuote: boolean; prime: number }) {
  return (
    <div className="box total">
      {prime > 0 && (
        <p className="prime">
          <span>Prioridad Prime (+{PRIME_PERCENT} %)</span>
          <span>{money(prime)}</span>
        </p>
      )}
      <span>Total</span>
      <strong>{total === 0 && toQuote ? 'A cotizar' : money(total)}</strong>
      {toQuote && total > 0 && <p className="help">Falta sumar lo que está «A cotizar»: VANTIA te confirma ese valor.</p>}
    </div>
  )
}
