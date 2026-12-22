import { useApp } from '../store/store'
import { navCounts } from '../domain/shell'
import { USE_API } from '../services/dataSource'
import { useStageCountsQuery } from '../services/queries/orders'
import { useDiscrepanciesQuery } from '../services/queries/verification'

const useLocalCounts = (): Record<string, number> => navCounts(useApp().s)

/** Órdenes por revisar y discrepancias, del servidor. Mientras cargan no se muestra nada. */
function useApiCounts(): Record<string, number> {
  const stages = useStageCountsQuery().data
  const discrepancies = useDiscrepanciesQuery().data
  return { '/ordenes': stages?.REVIEW ?? 0, '/discrepancias': discrepancies?.length ?? 0 }
}

/** Contadores del menú. El modo se decide al compilar, así que siempre corre el mismo hook. */
export const useNavCounts = USE_API ? useApiCounts : useLocalCounts
