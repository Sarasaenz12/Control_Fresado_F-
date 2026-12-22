// ===== Catálogo de productos: consultas al servidor (`ProductsController` del backend, solo ADMIN) =====
// El cuerpo de respuesta aún no está en el OpenAPI: el tipo `ProductApi` refleja `ProductView` del backend.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { AudienceApi, PendingChanges, ProductApi, createBody } from '../../domain/productsApi'
import { fetchAudit } from './audit'

export const productKeys = {
  all: ['products'] as const,
  list: () => [...productKeys.all, 'list'] as const,
  detail: (id: string) => [...productKeys.all, id] as const,
  photo: (id: string) => [...productKeys.all, id, 'photo'] as const,
  prices: (id: string) => [...productKeys.all, id, 'prices'] as const,
}

const byId = (id: string) => ({ params: { path: { id } } })

export const fetchProducts = (): Promise<ProductApi[]> => api.unwrap<ProductApi[]>(api.client.GET('/api/products') as never)

export const fetchProduct = (id: string): Promise<ProductApi> => api.unwrap<ProductApi>(api.client.GET('/api/products/{id}', byId(id)) as never)

export const createProduct = (body: ReturnType<typeof createBody>): Promise<ProductApi> =>
  api.unwrap<ProductApi>(api.client.POST('/api/products', { body } as never) as never)

/** Público en la URL. */
const AUDIENCE_SEGMENT: Record<AudienceApi, string> = { DOCTOR: 'doctor', DENTAL_TECHNICIAN: 'dental-technician', PUBLIC: 'public' }

/** Una parte de la ficha no se pudo guardar. `audience` nulo = la categoría y el material. */
export class SaveProductError extends Error {
  constructor(
    readonly audience: AudienceApi | null,
    readonly reason: unknown,
  ) {
    super('No se pudo guardar el producto')
  }
}

/**
 * Guarda solo lo que cambió, una parte tras otra. Si una falla se detiene ahí y dice cuál fue; las anteriores ya
 * quedaron guardadas y, al volver a leer el producto, dejan de aparecer como pendientes.
 */
export async function saveProduct(id: string, { product, versions }: PendingChanges): Promise<void> {
  const step = async (audience: AudienceApi | null, call: () => Promise<unknown>) => {
    try {
      await call()
    } catch (reason) {
      throw new SaveProductError(audience, reason)
    }
  }
  if (product) await step(null, () => api.unwrap(api.client.PATCH('/api/products/{id}', { ...byId(id), body: product } as never) as never))
  for (const { audience, body } of versions) {
    const path = { id, audience: AUDIENCE_SEGMENT[audience] }
    await step(audience, () => api.unwrap(api.client.PUT('/api/products/{id}/versions/{audience}', { params: { path }, body } as never) as never))
  }
}

export const fetchProductPhoto = (id: string): Promise<Blob> =>
  api.unwrap<Blob>(api.client.GET('/api/products/{id}/photo', { ...byId(id), parseAs: 'blob' }) as never)

export function uploadProductPhoto(id: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  return api.upload<void>('PUT', `/api/products/${encodeURIComponent(id)}/photo`, form)
}

export const removeProductPhoto = (id: string): Promise<void> => api.unwrap<void>(api.client.DELETE('/api/products/{id}/photo', byId(id)) as never)

/** El historial de precios son las entradas de la bitácora: no hay otra tabla. Las 100 más recientes. */
export const fetchPriceHistory = (id: string) =>
  fetchAudit({ entity: 'Product', entityId: id, action: 'PRODUCT_PRICE_CHANGED', limit: 100, offset: 0 }).then((page) => page.items)

export const useProductsQuery = () => useQuery({ queryKey: productKeys.list(), queryFn: fetchProducts })
export const useProductQuery = (id: string) => useQuery({ queryKey: productKeys.detail(id), queryFn: () => fetchProduct(id) })
export const useProductPhotoQuery = (id: string, enabled: boolean) =>
  useQuery({ queryKey: productKeys.photo(id), queryFn: () => fetchProductPhoto(id), enabled })
export const usePriceHistoryQuery = (id: string) => useQuery({ queryKey: productKeys.prices(id), queryFn: () => fetchPriceHistory(id) })

/** Toda escritura vuelve a leer los productos, también si falló: una parte pudo quedar guardada. */
function useProductMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: productKeys.all }), client.invalidateQueries({ queryKey: ['audit'] })]),
  })
}

export const useCreateProduct = () => useProductMutation(createProduct)
export const useSaveProduct = (id: string) => useProductMutation((changes: PendingChanges) => saveProduct(id, changes))
export const useUploadProductPhoto = (id: string) => useProductMutation((file: File) => uploadProductPhoto(id, file))
export const useRemoveProductPhoto = (id: string) => useProductMutation(() => removeProductPhoto(id))
