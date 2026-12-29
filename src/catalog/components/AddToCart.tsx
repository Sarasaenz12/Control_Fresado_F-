import { useRef } from 'react'
import { useCart } from '../cart/CartProvider'
import { lineToRemove } from '../domain/cart'
import type { CatalogProduct } from '../domain/products'

/**
 * Agregar al carrito; después se ve cuántos lleva, con − y +. Cada uno es otro procedimiento: el mismo producto puede ir en
 * otro color o en otros dientes.
 */
export function AddToCart({ product }: { product: CatalogProduct }) {
  const { cart, add, remove } = useCart()
  const addButton = useRef<HTMLButtonElement>(null)
  const count = cart.lines.filter((l) => l.productId === product.id).length
  const removeOne = () => {
    const line = lineToRemove(cart.lines, product.id)
    if (line) remove(line.id)
    // El − desaparece con el último: quien usa el teclado sigue en el mismo sitio.
    if (count === 1) addButton.current?.focus()
  }
  return (
    <div className="add">
      {count > 0 && (
        <button type="button" className="btn alt step" aria-label={`Quitar uno de ${product.name}`} onClick={removeOne}>
          −
        </button>
      )}
      <span className="qty" role="status">
        {count > 0 && (
          <>
            {count}
            <span className="sr-only"> en tu carrito</span>
          </>
        )}
      </span>
      <button
        ref={addButton}
        type="button"
        className={count > 0 ? 'btn step' : 'btn'}
        aria-label={`Agregar ${product.name} al carrito`}
        onClick={() => add(product.id)}
      >
        {count > 0 ? '+' : 'Agregar al carrito'}
      </button>
    </div>
  )
}
