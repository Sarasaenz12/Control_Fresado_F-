import { BarChart3, TrendingUp, ClipboardCheck, AlertTriangle } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Kpi } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { aggregate, total } from '../../domain/analytics'
import { ReportStats } from '../ReportStats'

/** Discrepancias: abiertas, resueltas, evolución y procedimiento. */
export function DiscrepanciesReport({ f }: { f: Filters }) {
  const { s } = useApp()
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Discrepancias registradas" value={total(s, 'discrepancies', f)} icon={AlertTriangle} tone="bad" />
        <Kpi label="Abiertas" value={total(s, 'discrepancies', { ...f, status: 'abierta' as Filters['status'] })} icon={AlertTriangle} tone="warn" />
        <Kpi label="Resueltas" value={total(s, 'discrepancies', { ...f, status: 'resuelta' as Filters['status'] })} icon={ClipboardCheck} tone="ok" />
      </ReportStats>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Evolución de discrepancias" icon={TrendingUp}>
          <SimpleChart data={aggregate(s, 'discrepancies', 'fecha', f, 'mes')} type="line" valueName="Discrepancias" color="#B44E6C" />
        </ChartCard>
        <ChartCard title="Por procedimiento" icon={BarChart3}>
          <SimpleChart data={aggregate(s, 'discrepancies', 'procedimiento', f)} type="bar" valueName="Discrepancias" color="#B44E6C" />
        </ChartCard>
      </div>
    </>
  )
}
