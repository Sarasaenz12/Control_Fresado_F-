// ===== Producción: tablero Kanban =====
import { Factory } from 'lucide-react'
import { Empty } from '../components/ui'
import { ProductionBoardFromApi } from '../components/production-api'
import { USE_API } from '../services/dataSource'

/** El tablero solo existe con el servidor: el prototipo local nunca lo tuvo. */
export function ProductionPage() {
  return USE_API ? (
    <ProductionBoardFromApi />
  ) : (
    <Empty icon={Factory} title="Tablero de producción" body="Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api)." />
  )
}
