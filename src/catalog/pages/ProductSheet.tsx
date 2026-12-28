import { Photo, Stars } from '../components/ProductBits'
import { CATEGORY_LABEL, priceLabel, type CatalogProduct } from '../domain/products'
import { PATHS } from '../router'

/** `product` nulo: el enlace es viejo o ese producto no está en el catálogo de quien mira. */
export function ProductSheet({ product, photoUrl }: { product: CatalogProduct | null; photoUrl: (id: string) => string }) {
  const back = (
    <p className="crumb">
      <a href={PATHS.home}>← Todos los productos</a>
    </p>
  )
  if (!product) {
    return (
      <>
        {back}
        <h1>Este producto no está en tu catálogo</h1>
      </>
    )
  }
  const price = priceLabel(product)
  return (
    <>
      {back}
      <article className="sheet">
        <Photo src={product.hasPhoto ? photoUrl(product.id) : null} alt={product.name} />
        <div>
          <div className="eyebrow">{CATEGORY_LABEL[product.category]}</div>
          <h1>{product.name}</h1>
          <Stars level={product.aestheticLevel} />
          {price ? (
            <div className="price">{price}</div>
          ) : (
            <a className="btn" href={PATHS.signIn(product.id)}>
              Entrar para ver el precio
            </a>
          )}
          <p>{product.description}</p>
          {product.facts.length > 0 && (
            <ul>
              {product.facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          )}
          {product.note && <p className="help">{product.note}</p>}
        </div>
      </article>
    </>
  )
}
