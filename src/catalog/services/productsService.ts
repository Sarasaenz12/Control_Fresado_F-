// ===== Los productos del catálogo contra el servidor =====
import type { Api } from '../../services/api/client'
import type { CatalogProduct } from '../domain/products'

export const createProductsService = ({ client, unwrap }: Api, apiUrl: string) => ({
  /** Con los precios del cliente que entró o, sin precio, los de los pacientes. */
  list: (priced: boolean) => unwrap<CatalogProduct[]>(client.GET(priced ? '/api/portal/me/products' : '/api/portal/products') as never),
  photoUrl: (id: string) => `${apiUrl}/api/portal/products/${id}/photo`,
})

export type ProductsService = ReturnType<typeof createProductsService>
