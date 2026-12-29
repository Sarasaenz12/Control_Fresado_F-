import { useEffect, useRef } from 'react'
import { useCart } from '../cart/CartProvider'
import { AddToCart } from '../components/AddToCart'
import { Photo, Stars } from '../components/ProductBits'
import type { Menu } from '../domain/menus'
import { priceLabel, type CatalogProduct } from '../domain/products'
import { PATHS } from '../router'

interface ProductSheetProps {
  /** Nulo: el enlace es viejo o ese producto no está en el catálogo de quien mira. */
  product: CatalogProduct | null
  menu: Menu
  photo: string | null
  signedIn: boolean
  onClose: () => void
}

/** La ficha, en una ventana sobre la lista. Se cierra con el botón, con Escape o tocando afuera. */
export function ProductSheet({ product, menu, photo, signedIn, onClose }: ProductSheetProps) {
  const { cart } = useCart()
  const order = product && (
    <>
      <AddToCart product={product} />
      {cart.lines.length > 0 && (
        <a className="see-cart" href={PATHS.cart}>
          Ver mi carrito →
        </a>
      )}
    </>
  )
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    closeButton.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      opener?.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    // oxlint-disable-next-line -- con el teclado se cierra con Escape o con el botón
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <button ref={closeButton} type="button" className="modal-close" onClick={onClose}>
          ✕ Cerrar
        </button>
        {product ? (
          <>
            <div className="eyebrow">{[menu.segment, menu.categories[product.category]].filter(Boolean).join(' / ')}</div>
            <h2 id="sheet-title">{product.name}</h2>
            <Stars level={product.aestheticLevel} />
            <section className="layout">
              <Photo src={photo} alt={product.name} className="photo" />
              <div className="panel">
                <div className="eyebrow">{menu.sheetEyebrow}</div>
                {priceLabel(product) && <div className="price">{priceLabel(product)}</div>}
                <p>{product.description}</p>
                <ul className="facts">
                  {product.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
                {product.note && <p className="smallnote">{product.note}</p>}
                {menu.kind !== 'PATIENTS' && order}
                {menu.kind === 'PATIENTS' && (
                  <div className="actions">
                    <button type="button" className="btn alt" onClick={onClose}>
                      Ver otros tratamientos
                    </button>
                    {!signedIn && (
                      <a className="btn" href={PATHS.signIn(product.id)}>
                        Soy odontólogo o técnico: ver precio
                      </a>
                    )}
                  </div>
                )}
                {menu.kind === 'PATIENTS' && !signedIn && order}
              </div>
            </section>
            <p className="footer">{menu.footer}</p>
          </>
        ) : (
          <h2 id="sheet-title">Este producto no está en tu catálogo</h2>
        )}
      </div>
    </div>
  )
}
