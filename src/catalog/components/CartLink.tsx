import { useCart } from '../cart/CartProvider'
import { PATHS } from '../router'
import { CartIcon } from './icons'

/** El carrito, con cuántos procedimientos lleva. */
export function CartLink() {
  const { length } = useCart().cart.lines
  return (
    <a className="round" href={PATHS.cart} aria-label={length > 0 ? `Tu carrito: ${length}` : 'Tu carrito'} title="Tu carrito">
      <CartIcon />
      {length > 0 && <span className="cart-count">{length}</span>}
    </a>
  )
}
