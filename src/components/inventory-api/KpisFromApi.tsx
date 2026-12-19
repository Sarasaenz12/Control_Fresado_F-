// ===== KPI del inventario calculados con las existencias del servidor =====
import { InventoryKpis, type KpiTarget } from '../inventory'
import { stockKpis } from '../../domain/stockSummary'
import { useStockQuery } from '../../services/queries/inventory'

/** Mientras cargan (o si fallan) muestra «—»; el error ya lo explica la tabla de existencias. */
export function KpisFromApi(props: { active?: KpiTarget; onOpen: (t: KpiTarget) => void }) {
  const { data } = useStockQuery()
  return <InventoryKpis k={data && stockKpis(data)} {...props} />
}
