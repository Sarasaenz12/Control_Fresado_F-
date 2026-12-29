import { useCart } from '../cart/CartProvider'
import { PATHS } from '../router'
import { BasketIcon } from './icons'

/** La canasta, con cuántos procedimientos lleva. */
export function CartLink() {
  const { length } = useCart().cart.lines
  return (
    <a className="cart-link" href={PATHS.cart} aria-label={length > 0 ? `Tu carrito: ${length}` : 'Tu carrito'} title="Tu carrito">
      <BasketIcon />
      {length > 0 && <span className="badge">{length}</span>}
    </a>
  )
}
