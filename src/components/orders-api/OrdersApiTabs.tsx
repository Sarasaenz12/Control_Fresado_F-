// ===== Pestañas de Órdenes en modo API: por etapa, el historial y la revisión documental =====
import { FileQuestion } from 'lucide-react'
import { go } from '../../store/store'
import { Tabs } from '../ui'
import { useStageCountsQuery } from '../../services/queries/orders'

/** Pestaña → dirección. */
const PATH = {
  pendientes: '/ordenes',
  'por-revisar': '/ordenes/por-revisar',
  historial: '/ordenes/historial',
  revision: '/ordenes/revision',
} as const
export type OrdersApiTab = keyof typeof PATH

export function OrdersApiTabs({ value }: { value: OrdersApiTab }) {
  const counts = useStageCountsQuery().data
  return (
    <div className="mb-4">
      <Tabs
        value={value}
        onChange={(v) => go(PATH[v])}
        tabs={[
          { value: 'pendientes', label: 'Pendientes', count: counts?.PENDING },
          { value: 'por-revisar', label: 'Por revisar', count: counts?.REVIEW },
          { value: 'historial', label: 'Historial' },
          { value: 'revision', label: 'Revisión documental', icon: FileQuestion },
        ]}
      />
    </div>
  )
}
