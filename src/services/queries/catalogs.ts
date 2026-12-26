// ===== Catálogos y referencias de disco: administración contra el servidor =====
// Configuración ve todo (también lo desactivado); los formularios de ingreso usan `useReferencesQuery` y
// `useSuppliersQuery` de `inventory.ts`, que traen solo lo activo. Todo cuelga de `['inventory']`: un cambio aquí
// refresca existencias, ingresos y selectores juntos.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { CatalogKindApi } from '../../domain/catalogsApi'
import { inventoryKeys, type CatalogOption, type ReferenceOption } from './inventory'

export interface ReferenceCreateBody {
  materialId: string
  brandId: string
  discTypeId: string
  colorId: string
  diameter: number
  height: number
  minStock: number | null
  code: string | null
}

export interface ReferencePatch {
  id: string
  minStock?: number | null
  code?: string | null
  active?: boolean
}

export interface CatalogPatch {
  kind: CatalogKindApi
  id: string
  name?: string
  active?: boolean
}

export const catalogKeys = {
  list: (kind: CatalogKindApi) => [...inventoryKeys.all, 'catalogs', kind] as const,
  allReferences: () => [...inventoryKeys.all, 'references', 'all'] as const,
}

const all = { includeInactive: 'true' }

export const fetchCatalog = (kind: CatalogKindApi): Promise<CatalogOption[]> =>
  api.unwrap<CatalogOption[]>(api.client.GET('/api/inventory/catalogs/{kind}', { params: { path: { kind }, query: all } } as never) as never)

export const createCatalogItem = ({ kind, name }: { kind: CatalogKindApi; name: string }): Promise<CatalogOption> =>
  api.unwrap<CatalogOption>(api.client.POST('/api/inventory/catalogs/{kind}', { params: { path: { kind } }, body: { name } } as never) as never)

export const updateCatalogItem = ({ kind, id, ...body }: CatalogPatch): Promise<CatalogOption> =>
  api.unwrap<CatalogOption>(api.client.PATCH('/api/inventory/catalogs/{kind}/{id}', { params: { path: { kind, id } }, body } as never) as never)

export const fetchAllReferences = (): Promise<ReferenceOption[]> =>
  api.unwrap<ReferenceOption[]>(api.client.GET('/api/inventory/references', { params: { query: all } } as never) as never)

export const createReference = (body: ReferenceCreateBody): Promise<ReferenceOption> =>
  api.unwrap<ReferenceOption>(api.client.POST('/api/inventory/references', { body } as never) as never)

export const updateReference = ({ id, ...body }: ReferencePatch): Promise<ReferenceOption> =>
  api.unwrap<ReferenceOption>(api.client.PATCH('/api/inventory/references/{id}', { params: { path: { id } }, body } as never) as never)

export const useCatalogQuery = (kind: CatalogKindApi) => useQuery({ queryKey: catalogKeys.list(kind), queryFn: () => fetchCatalog(kind) })

export const useAllReferencesQuery = (enabled = true) => useQuery({ queryKey: catalogKeys.allReferences(), queryFn: fetchAllReferences, enabled })

/** Toda escritura refresca inventario entero: un nombre o un mínimo nuevo se ve en existencias y selectores. */
function useInventoryMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => client.invalidateQueries({ queryKey: inventoryKeys.all }) })
}

export const useCreateCatalogItem = () => useInventoryMutation(createCatalogItem)
export const useUpdateCatalogItem = () => useInventoryMutation(updateCatalogItem)
export const useCreateReference = () => useInventoryMutation(createReference)
export const useUpdateReference = () => useInventoryMutation(updateReference)
