// ===== Pestañas de Órdenes en modo API: la lista y la revisión documental =====
import { FileQuestion } from 'lucide-react'
import { go } from '../../store/store'
import { Tabs } from '../ui'

export type OrdersApiTab = 'lista' | 'revision'

export function OrdersApiTabs({ value }: { value: OrdersApiTab }) {
  return (
    <div className="mb-4">
      <Tabs
        value={value}
        onChange={(v) => go(v === 'lista' ? '/ordenes' : '/ordenes/revision')}
        tabs={[
          { value: 'lista', label: 'Todas las órdenes' },
          { value: 'revision', label: 'Revisión documental', icon: FileQuestion },
        ]}
      />
    </div>
  )
}
