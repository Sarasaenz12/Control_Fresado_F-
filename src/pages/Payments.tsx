// ===== Pagos: órdenes por cobrar y sus abonos =====
import { Wallet } from 'lucide-react'
import { Empty, PageHeader } from '../components/ui'
import { PaymentsFromApi } from '../components/payments-api'
import { USE_API } from '../services/dataSource'

/** `/pagos`. Solo existe con el servidor. */
export function PaymentsPage() {
  if (!USE_API) return <Empty icon={Wallet} title="Pagos" body="Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api)." />
  return (
    <div className="anim-in">
      <PageHeader title="Pagos" subtitle="Lo que debe cada orden. Lo pendiente se avisa y no frena la producción." />
      <PaymentsFromApi />
    </div>
  )
}
