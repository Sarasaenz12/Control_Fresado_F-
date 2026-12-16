import { TrendingUp, Stethoscope, ClipboardCheck } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { ChartCard, SimpleChart } from '../charts'
import { aggregate } from '../../domain/analytics'
import { DataCard } from './DataCard'

/** Órdenes por estado de verificación, por mes y por cliente. */
export function OrdersReport({ f }: { f: Filters }) {
  const { s } = useApp()
  const byStatus = aggregate(s, 'orders', 'estado', f)
  const byDate = aggregate(s, 'orders', 'fecha', { ...f, status: 'completa' }, 'mes')
  const byClient = aggregate(s, 'orders', 'cliente', f)
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Órdenes por estado de verificación" icon={ClipboardCheck}>
          <SimpleChart data={byStatus} type="donut" valueName="Órdenes" />
        </ChartCard>
        <ChartCard title="Órdenes completas por mes de creación" icon={TrendingUp}>
          <SimpleChart data={byDate} type="bar" valueName="Órdenes" />
        </ChartCard>
      </div>
      <ChartCard title="Órdenes por cliente" icon={Stethoscope}>
        <SimpleChart data={byClient} type="hbar" valueName="Órdenes" />
      </ChartCard>
      <DataCard headers={['Estado', 'Órdenes']} rows={byStatus.map((d) => [d.label, d.value])} />
    </>
  )
}
