import { useApp } from '../store/store'
import { useIsAdmin } from '../auth/role'
import { navCounts } from '../domain/shell'
import { USE_API } from '../services/dataSource'
import { useStageCountsQuery } from '../services/queries/orders'
import { useDiscrepanciesQuery } from '../services/queries/verification'

const useLocalCounts = (): Record<string, number> => navCounts(useApp().s)

/** Órdenes por revisar y discrepancias, del servidor. Mientras cargan no se muestra nada. */
function useApiCounts(): Record<string, number> {
  // Revisar órdenes y ver discrepancias es de Camila: a los demás ni se les pregunta al servidor.
  const isAdmin = useIsAdmin()
  const stages = useStageCountsQuery().data
  const discrepancies = useDiscrepanciesQuery(isAdmin).data
  return { '/ordenes': (isAdmin && stages?.REVIEW) || 0, '/discrepancias': discrepancies?.length ?? 0 }
}

/** Contadores del menú. El modo se decide al compilar, así que siempre corre el mismo hook. */
export const useNavCounts = USE_API ? useApiCounts : useLocalCounts
