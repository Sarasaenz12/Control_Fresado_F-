// ===== Ciclo de vida de un disco =====
// Ingreso, número, entrega y final, con sus fechas. Lo que no se conoce se dice; no se estima cuánto material queda.
import { CalendarCheck, Hash, PackageCheck, PackagePlus } from 'lucide-react'
import { cx } from '../ui'
import { lifeSteps, storeDays } from '../../domain/discsApi'
import { fdate, plural, today } from '../../domain/labels'
import type { DiscApi, DiscHistoryApi } from '../../services/queries/discs'

const ICONS = [PackagePlus, Hash, PackageCheck, CalendarCheck]

export function DiscLifecycle({ disc, history }: { disc: DiscApi; history: DiscHistoryApi }) {
  const inStore = storeDays(history, today())
  return (
    <>
      <ol aria-label="Ciclo de vida" className="grid gap-3 sm:grid-cols-4">
        {lifeSteps(disc, history).map((step, i) => {
          const Icon = ICONS[i]
          return (
            <li key={step.title} className="flex gap-3 sm:flex-col sm:gap-2">
              <span
                className={cx(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  step.done ? 'bg-brand text-white' : 'border-2 border-dashed border-line text-ink-3',
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-sm">
                <span className="block font-semibold">{step.title}</span>
                {step.date && <span className="block text-xs text-ink-2">{fdate(step.date)}</span>}
                <span className="block text-xs text-ink-2">{step.text}</span>
              </span>
            </li>
          )
        })}
      </ol>
      {inStore !== null && <p className="mt-3 text-xs text-ink-3">En bodega: {plural(inStore, 'día', 'días')}</p>}
    </>
  )
}
