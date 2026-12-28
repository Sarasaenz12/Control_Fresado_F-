import { useCart } from '../../cart/CartProvider'
import { nextStep, type OrderLine } from '../../domain/cart'
import { FROM_CART, PATHS, stepPath } from '../../router'
import type { ProductsService } from '../../services/productsService'
import { OrderFrame } from './OrderFrame'

interface CartPageProps {
  lines: OrderLine[]
  service: ProductsService
  signedIn: boolean
}

/** Sin precios: ya los vio en el catálogo, y la suma sale al final, en el resumen. */
export function CartPage({ lines, service, signedIn }: CartPageProps) {
  const { cart, remove } = useCart()
  const back = { href: PATHS.home, label: 'Seguir mirando' }
  if (lines.length === 0) {
    return (
      <OrderFrame
        eyebrow="Tu pedido"
        title="Tu carrito está vacío"
        lead="Agrega los productos que necesitas y después te preguntamos los datos de cada uno."
        back={back}
      >
        <a className="btn" href={PATHS.home}>
          Ver los productos
        </a>
      </OrderFrame>
    )
  }
  const available = lines.filter((l) => l.product)
  return (
    <OrderFrame eyebrow="Tu pedido" title="Tu carrito" lead="Al continuar te preguntamos los dientes, el color y los datos de cada procedimiento." back={back}>
      <ul className="lines">
        {lines.map(({ id, product, ready }) => (
          <li key={id} className="box line">
            {product?.hasPhoto ? <img src={service.photoUrl(product.id)} alt="" loading="lazy" /> : <span className="no-photo" />}
            <div>
              <h2>{product?.name ?? 'Este producto ya no está en tu catálogo'}</h2>
              {product && signedIn && (
                <p>
                  <a href={PATHS.procedure(id)}>{ready ? '✓ Listo · Cambiar' : 'Falta responder'}</a>
                </p>
              )}
            </div>
            <button type="button" className="quiet" aria-label={`Quitar ${product?.name ?? 'el producto'}`} onClick={() => remove(id)}>
              Quitar
            </button>
          </li>
        ))}
      </ul>
      {available.length > 0 && (
        <div className="bottom">
          <a className="btn" href={signedIn ? stepPath(nextStep(cart, lines)) : PATHS.signIn(FROM_CART)}>
            {signedIn ? 'Continuar' : 'Entrar para continuar'}
          </a>
          {!signedIn && <p className="help">Tu carrito se conserva al entrar o al crear tu cuenta.</p>}
        </div>
      )}
    </OrderFrame>
  )
}
