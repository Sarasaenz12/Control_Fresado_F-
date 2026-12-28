import { useCallback, useEffect, useState } from 'react'
import { toApiError } from '../../services/api/errors'
import type { CatalogProduct } from '../domain/products'
import type { ProductsService } from '../services/productsService'

interface Loaded {
  products: CatalogProduct[] | null
  error: string | null
}
const LOADING: Loaded = { products: null, error: null }

/** Los productos de quien mira. Si entra o sale se vuelven a pedir: cambian los precios. */
export function useProducts(service: ProductsService, signedIn: boolean) {
  const [state, setState] = useState(LOADING)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    setState(LOADING)
    service.list(signedIn).then(
      (products) => current && setState({ products, error: null }),
      (cause: unknown) => current && setState({ products: null, error: toApiError(cause).message }),
    )
    return () => {
      current = false
    }
  }, [service, signedIn, attempt])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, retry }
}
