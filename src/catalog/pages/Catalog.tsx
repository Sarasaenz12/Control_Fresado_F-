import { useLayoutEffect, useRef, useState } from 'react'
import { Notice } from '../components/fields'
import { Shop } from '../components/Shop'
import { useProducts } from '../components/useProducts'
import type { ProductFilter } from '../domain/products'
import type { ProductsService } from '../services/productsService'
import { ProductList } from './ProductList'
import { ProductSheet } from './ProductSheet'

/** Los productos: la lista o, con `productId`, la ficha de uno. Al volver, la lista sigue filtrada y donde iba. */
export function Catalog({ service, signedIn, productId }: { service: ProductsService; signedIn: boolean; productId: string | null }) {
  const { products, error, retry } = useProducts(service, signedIn)
  const [filter, setFilter] = useState<ProductFilter>({ q: '', category: null })
  const listScroll = useRef(0)
  useLayoutEffect(() => {
    if (!productId && listScroll.current) window.scrollTo(0, listScroll.current)
  }, [productId])

  function content() {
    if (error) {
      return (
        <>
          <Notice tone="bad">{error}</Notice>
          <button type="button" className="btn" onClick={retry}>
            Intentar de nuevo
          </button>
        </>
      )
    }
    if (!products) return <p className="lead">Cargando los productos…</p>
    if (productId) {
      return <ProductSheet product={products.find((p) => p.id === productId) ?? null} photoUrl={service.photoUrl} />
    }
    return (
      <ProductList
        products={products}
        signedIn={signedIn}
        filter={filter}
        onFilter={setFilter}
        photoUrl={service.photoUrl}
        onOpen={() => {
          listScroll.current = window.scrollY
        }}
      />
    )
  }
  return <Shop signedIn={signedIn}>{content()}</Shop>
}
