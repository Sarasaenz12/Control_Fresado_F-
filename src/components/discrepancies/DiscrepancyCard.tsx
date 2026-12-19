import { AlertTriangle } from 'lucide-react'
import type { Discrepancy } from '../../models/types'
import { useApp } from '../../store/store'
import { cx } from '../ui'
import { patientName, procName } from '../domain'
import { diffLabel } from '../../domain/rules'
import { DISC_TYPE_LABEL } from '../../domain/labels'
import { discrepancyLine } from '../../domain/discrepancyView'
import { DiscrepancyBadge } from './DiscrepancyBadge'

/** Discrepancia en la vista de celular. */
export function DiscrepancyCard({ d }: { d: Discrepancy }) {
  const { s } = useApp()
  const { o, l } = discrepancyLine(s, d)
  return (
    <div className="flex items-start gap-3">
      <AlertTriangle className={cx('mt-0.5 h-5 w-5', d.status === 'abierta' ? 'text-bad' : 'text-ok')} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          Orden {d.orderId} · {l ? procName(s, l.procedure) : ''}
        </p>
        <p className="text-xs text-ink-3">
          {o ? patientName(s, o.patient) : ''} · {DISC_TYPE_LABEL[d.type]}
        </p>
        <p className="mt-1 text-xs">
          Autorizadas {d.authorized} · fresadas {d.milled} · <b className="text-bad">{diffLabel(d.authorized, d.milled)}</b>
        </p>
      </div>
      <DiscrepancyBadge status={d.status} />
    </div>
  )
}
