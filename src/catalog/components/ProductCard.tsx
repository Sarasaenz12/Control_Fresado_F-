import type { ReactNode } from 'react'
import type { Menu } from '../domain/menus'
import { priceLabel, type CatalogProduct } from '../domain/products'
import { Photo, Stars } from './ProductBits'

interface ProductCardProps {
  product: CatalogProduct
  menu: Menu
  photo: string | null
  href: string
  /** Botones de la tarjeta. */
  children?: ReactNode
}

export function ProductCard({ product, menu, photo, href, children }: ProductCardProps) {
  const price = priceLabel(product)
  return (
    <article className="card">
      <Photo src={photo} alt={product.name} />
      <div className="ct">
        <div className="eyebrow">{[menu.segment, menu.categories[product.category]].filter(Boolean).join(' · ')}</div>
        <h2>{product.name}</h2>
        <Stars level={product.aestheticLevel} />
        {price && <div className="money">{price}</div>}
        <p>{product.summary}</p>
        <a className="link" href={href} aria-label={`${menu.cardLink}: ${product.name}`}>
          {menu.cardLink} →
        </a>
        {children}
      </div>
    </article>
  )
}
