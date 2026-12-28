import { useCart } from '../cart/CartProvider'
import type { CatalogProduct } from '../domain/products'
import { PATHS } from '../router'

/** Cada vez que se agrega es otro procedimiento: el mismo producto puede ir en otro color o en otros dientes. */
export function AddToCart({ product }: { product: CatalogProduct }) {
  const { cart, add } = useCart()
  const count = cart.lines.filter((l) => l.productId === product.id).length
  return (
    <div className="add">
      <button type="button" className={count > 0 ? 'btn alt' : 'btn'} aria-label={`Agregar ${product.name} al carrito`} onClick={() => add(product.id)}>
        {count > 0 ? 'Agregar otro' : 'Agregar al carrito'}
      </button>
      <span role="status">{count > 0 && <a href={PATHS.cart}>En tu carrito{count > 1 && ` (${count})`} →</a>}</span>
    </div>
  )
}
