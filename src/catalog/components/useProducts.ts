import { useCallback } from 'react'
import type { ProductsService } from '../services/productsService'
import { useLoad } from './useLoad'

/** Los productos de quien mira: los de su lista de precios o los de los pacientes, sin precio. */
export function useProducts(service: ProductsService, priced: boolean) {
  const { data: products, ...rest } = useLoad(useCallback(() => service.list(priced), [service, priced]))
  return { products, ...rest }
}
