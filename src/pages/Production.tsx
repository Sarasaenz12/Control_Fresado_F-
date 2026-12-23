// ===== Producción: tablero Kanban =====
import { Factory } from 'lucide-react'
import { useRoute } from '../store/store'
import { Empty } from '../components/ui'
import { ProductionBoardFromApi } from '../components/production-api'
import { USE_API } from '../services/dataSource'

/** El tablero solo existe con el servidor: el prototipo local nunca lo tuvo. */
export function ProductionPage() {
  // `?tecnico=…` (desde un aviso) abre el tablero ya filtrado.
  const { query } = useRoute()
  return USE_API ? (
    <ProductionBoardFromApi key={query.tecnico} technician={query.tecnico} />
  ) : (
    <Empty icon={Factory} title="Tablero de producción" body="Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api)." />
  )
}
