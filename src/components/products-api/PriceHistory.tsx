// ===== Historial de precios de un producto: quién, cuándo, antes y después =====
import { ArrowRight } from 'lucide-react'
import { Card } from '../ui'
import { QueryState } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { priceHistory } from '../../domain/productsApi'
import { usePriceHistoryQuery } from '../../services/queries/products'

export function PriceHistory({ id }: { id: string }) {
  return (
    <Card title="Historial de precios" pad={false}>
      <QueryState query={usePriceHistoryQuery(id)} loadingLabel="Cargando historial…" emptyTitle="Sin precios registrados">
        {(entries) => (
          <ul className="divide-y divide-line/70" aria-label="Historial de precios">
            {priceHistory(entries).map((h) => (
              <li key={h.id} className="px-5 py-3 text-sm">
                <p className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{h.audience}:</span>
                  {h.before ? (
                    <>
                      <span className="text-ink-3 line-through">{h.before}</span>
                      <ArrowRight className="h-3 w-3 text-ink-3" aria-label="pasó a" />
                      <span>{h.after}</span>
                    </>
                  ) : (
                    <span>{h.after} (precio inicial)</span>
                  )}
                </p>
                <p className="text-xs text-ink-3">
                  {fdatetime(h.occurredAt)} · {h.actorName ?? 'Sistema'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Card>
  )
}
