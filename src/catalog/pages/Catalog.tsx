import { useCallback, useMemo, useState } from 'react'
import { MenuFilters } from '../components/MenuFilters'
import { MenuIntro } from '../components/MenuIntro'
import { ProductCard } from '../components/ProductCard'
import { useProducts } from '../components/useProducts'
import { useReveal } from '../components/useReveal'
import { countLabel, filterProducts, MENUS, type MenuKind, type ProductFilter } from '../domain/menus'
import type { CatalogProduct } from '../domain/products'
import { PATHS, replaceRoute, useStartAtTop } from '../router'
import type { ProductsService } from '../services/productsService'
import { ProductSheet } from './ProductSheet'
import '../menu.css'

/** El mismo formulario de los catálogos publicados, mientras el pedido se hace por aquí. */
const ORDER_FORM_URL = 'https://forms.gle/ambXwxibeqfEpbhJA'

interface CatalogProps {
  service: ProductsService
  kind: MenuKind
  signedIn: boolean
  /** El producto que tiene la ficha abierta. */
  productId: string | null
}

export function Catalog({ service, kind, signedIn, productId }: CatalogProps) {
  const menu = MENUS[kind]
  const patients = kind === 'PATIENTS'
  const { products, error, retry } = useProducts(service, !patients)
  const [filter, setFilter] = useState<ProductFilter>({ q: '', group: null })
  const found = useMemo(() => filterProducts(products ?? [], menu, filter), [products, menu, filter])
  const cards = useReveal<HTMLElement>(found)
  // Un doctor que les muestra el catálogo a sus pacientes sigue en esa vista al abrir y cerrar una ficha.
  const showing = patients && signedIn
  const pathOf = showing ? PATHS.patients : PATHS.product
  const close = useCallback(() => replaceRoute(showing ? PATHS.patients() : PATHS.home), [showing])
  const photoOf = (p: CatalogProduct) => (p.hasPhoto ? service.photoUrl(p.id) : null)
  const opened = products?.find((p) => p.id === productId) ?? null
  const sheetOpen = productId !== null && products !== null
  useStartAtTop()

  return (
    <div className={patients ? 'menu patients' : 'menu'}>
      {/* `inert`: con la ficha abierta, el teclado y los lectores de pantalla no llegan a lo de atrás. */}
      <main className="wrap" {...{ inert: sheetOpen ? '' : undefined }}>
        <MenuIntro menu={menu} signedIn={signedIn} total={products?.length ?? null} />
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button type="button" className="btn" onClick={retry}>
              Intentar de nuevo
            </button>
          </div>
        )}
        {!products && !error && <p className="muted">Cargando…</p>}
        {products && (
          <>
            <MenuFilters menu={menu} products={products} filter={filter} onFilter={setFilter} />
            <p className="muted count" role="status">
              {countLabel(menu, found.length)}
            </p>
            <section className="cards" ref={cards}>
              {found.map((p) => (
                <ProductCard key={p.id} product={p} menu={menu} photo={photoOf(p)} href={pathOf(p.id)} />
              ))}
            </section>
          </>
        )}
        <footer className="footer">
          {menu.footer} <a href={PATHS.dataPolicy}>Datos y cookies</a>
        </footer>
      </main>
      {!patients && !sheetOpen && (
        <a className="order-fab" href={ORDER_FORM_URL} target="_blank" rel="noopener" aria-label="Crea tu orden aquí (abre el formulario)">
          <span className="msg">Crea tu orden aquí</span>
          <span className="hand" aria-hidden="true">
            👆
          </span>
        </a>
      )}
      {sheetOpen && <ProductSheet product={opened} menu={menu} photo={opened && photoOf(opened)} signedIn={signedIn} onClose={close} />}
    </div>
  )
}
