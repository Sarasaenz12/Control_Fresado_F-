import { money } from '../../domain/products'

/** `toQuote`: hay algo que VANTIA todavía tiene que cotizar. */
export function Total({ total, toQuote }: { total: number; toQuote: boolean }) {
  return (
    <div className="box total">
      <span>Total</span>
      <strong>{total === 0 && toQuote ? 'A cotizar' : money(total)}</strong>
      {toQuote && total > 0 && <p className="help">Falta sumar lo que está «A cotizar»: VANTIA te confirma ese valor.</p>}
    </div>
  )
}
