import { Sheet } from 'lucide-react'
import type { Order, ReviewDoc } from '../../models/types'
import { useApp } from '../../store/store'
import { Card } from '../ui'
import { PayBadge } from '../domain'
import { appLinesSummary, extractedLinesSummary } from '../../domain/reviewDocs'

/** Lo que dice Google Sheets frente a lo leído del PDF y, si existe, la orden del aplicativo. */
export function SheetsComparison({ sheets, ex, existing }: { sheets: NonNullable<ReviewDoc['sheetsData']>; ex: ReviewDoc['extracted']; existing?: Order }) {
  const { s } = useApp()
  return (
    <Card title="Comparación con Google Sheets" icon={Sheet}>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-[11px] font-semibold uppercase text-ink-3">Google Sheets</p>
          <p className="mt-1 font-semibold">Orden {sheets.orderId}</p>
          <p className="text-ink-2">{sheets.summary}</p>
          <div className="mt-1">
            <PayBadge s={sheets.payment} />
          </div>
        </div>
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-[11px] font-semibold uppercase text-ink-3">PDF</p>
          <p className="mt-1 font-semibold">Orden {ex.orderId ?? '—'}</p>
          <p className="text-ink-2">{extractedLinesSummary(s, ex.lines)}</p>
        </div>
      </div>
      {existing && <p className="mt-2 text-xs text-ink-2">En el aplicativo: {appLinesSummary(s, existing)}</p>}
    </Card>
  )
}
