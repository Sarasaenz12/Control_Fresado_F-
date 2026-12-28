import { Photo, Stars } from '../components/ProductBits'
import { CATEGORY_LABEL, categoryCounts, filterProducts, priceLabel, type CatalogProduct, type Category, type ProductFilter } from '../domain/products'
import { PATHS } from '../router'

interface ProductListProps {
  products: CatalogProduct[]
  signedIn: boolean
  filter: ProductFilter
  onFilter: (filter: ProductFilter) => void
  photoUrl: (id: string) => string
  onOpen: () => void
}

export function ProductList({ products, signedIn, filter, onFilter, photoUrl, onOpen }: ProductListProps) {
  const found = filterProducts(products, filter)
  const chip = (category: Category | null, label: string, count: number) => (
    <button key={label} type="button" className="chip" aria-pressed={filter.category === category} onClick={() => onFilter({ ...filter, category })}>
      {label} <small>{count}</small>
    </button>
  )
  return (
    <>
      <section className="hero">
        <div className="eyebrow">Catálogo VANTIA</div>
        <h1>Nuestros productos y servicios</h1>
        {signedIn ? (
          <p className="lead">Estos son tus precios.</p>
        ) : (
          <>
            <p className="lead">Mira lo que hacemos. Para ver los precios, entra o crea tu cuenta.</p>
            <div className="cta">
              <a className="btn" href={PATHS.register()}>
                Crear mi cuenta
              </a>
              <a className="btn ghost" href={PATHS.signIn()}>
                Entrar
              </a>
            </div>
          </>
        )}
      </section>
      <div className="control">
        <input
          type="search"
          aria-label="Buscar productos"
          placeholder="Buscar corona, carilla, zirconia…"
          value={filter.q}
          onChange={(e) => onFilter({ ...filter, q: e.target.value })}
        />
      </div>
      <div className="chips" role="group" aria-label="Filtrar por categoría">
        {chip(null, 'Todos', products.length)}
        {categoryCounts(products).map(({ category, count }) => chip(category, CATEGORY_LABEL[category], count))}
      </div>
      <p className="count" role="status">
        {found.length === 0 ? 'Ningún producto coincide con tu búsqueda.' : `${found.length} ${found.length === 1 ? 'producto' : 'productos'}`}
      </p>
      <ul className="products">
        {found.map((p) => (
          <li key={p.id}>
            <a href={PATHS.product(p.id)} onClick={onOpen}>
              <Photo src={p.hasPhoto ? photoUrl(p.id) : null} />
              <div className="eyebrow">{CATEGORY_LABEL[p.category]}</div>
              <h2>{p.name}</h2>
              <Stars level={p.aestheticLevel} />
              {priceLabel(p) && <div className="price">{priceLabel(p)}</div>}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}
