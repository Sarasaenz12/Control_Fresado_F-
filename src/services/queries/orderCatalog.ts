// ===== Catálogo del cliente de una orden =====
import { useMemo } from 'react'
import type { ClientTypeApi } from '../../domain/clientsApi'
import { catalogProcedures } from '../../domain/orderCatalog'
import { useProductsQuery } from './products'

/** Los procedimientos con su precio; `catalog` es undefined mientras no se sepa el cliente o no haya cargado. */
export function useOrderCatalog(clientType?: ClientTypeApi) {
  const query = useProductsQuery()
  const catalog = useMemo(() => (clientType && query.data ? catalogProcedures(query.data, clientType) : undefined), [query.data, clientType])
  return { query, catalog }
}
