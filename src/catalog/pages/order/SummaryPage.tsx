import { useCart } from '../../cart/CartProvider'
import { cartTotal, needsCase, nextStep, type OrderLine } from '../../domain/cart'
import { money, type CatalogProduct } from '../../domain/products'
import { chargesOf, describe, extrasOf } from '../../domain/questions'
import { PATHS, stepPath } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Total } from './Total'

/** Todo lo que va a pedir, para revisarlo antes de enviarlo. */
export function SummaryPage({ lines, products }: { lines: OrderLine[]; products: CatalogProduct[] }) {
  const { cart, files, remove } = useCart()
  const extras = extrasOf(products)
  const pending = nextStep(cart, lines)
  const withCase = needsCase(lines)
  return (
    <OrderFrame eyebrow="Tu pedido" title="Revisa tu pedido" back={{ href: withCase ? PATHS.case : PATHS.cart, label: 'Anterior' }}>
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
          <h2>{cart.caseMethod === 'PHYSICAL' ? 'Envías el modelo físico' : cart.caseMethod === 'DIGITAL' ? 'Envías archivos STL' : 'Tu caso'}</h2>
          {files.length > 0 ? (
            <ul className="bullets">
              {files.map(({ id, file }) => (
                <li key={id}>{file.name}</li>
              ))}
            </ul>
          ) : (
            <p className="help">{cart.caseMethod === 'DIGITAL' ? 'Todavía no has subido archivos.' : 'Sin archivos.'}</p>
          )}
          <p className="acts">
            <a href={PATHS.case}>Cambiar</a>
          </p>
        </section>
      )}
      {/* Con algo sin responder, la suma diría menos de lo que cuesta. */}
      {pending.page !== 'procedure' && <Total {...cartTotal(lines, products)} />}
      <div className="bottom">
        {pending.page === 'summary' ? (
          <p className="notice" role="status">
            Tu pedido está completo. Enviarlo desde aquí todavía no está disponible.
          </p>
        ) : (
          <a className="btn" href={stepPath(pending)}>
            Responder lo que falta
          </a>
        )}
      </div>
    </OrderFrame>
  )
}
