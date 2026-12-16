import { useState } from 'react'
import { AlertTriangle, Plus } from 'lucide-react'
import type { Order } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, Button, Card, Empty, cx } from '../ui'
import { procName } from '../domain'
import { ManualDiscrepancyModal } from '../editors'
import { DISC_TYPE_LABEL, fdatetime } from '../../domain/labels'
import { orderDiscrepancies } from '../../domain/orderDetail'

/** Discrepancias de la orden, con registro manual. */
export function DiscrepanciesTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const list = orderDiscrepancies(s, o.id)
  return (
    <Card
      title="Discrepancias de la orden"
      action={
        <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
          Registrar manual
        </Button>
      }
    >
      {list.length ? (
        <div className="space-y-2">
          {list.map((d) => {
            const l = o.lines.find((x) => x.id === d.lineId)
            return (
              <a
                key={d.id}
                href={`#/discrepancias?id=${d.id}`}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 hover:border-brand"
              >
                <AlertTriangle className={cx('h-5 w-5', d.status === 'abierta' ? 'text-bad' : 'text-ok')} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {l ? procName(s, l.procedure) : ''} · {DISC_TYPE_LABEL[d.type]}
                  </span>
                  <span className="block text-xs text-ink-3">
                    Autorizadas {d.authorized} · fresadas {d.milled} · detectada {fdatetime(d.detectedAt)}
                  </span>
                  {d.notes && <span className="block text-xs text-ink-2">{d.notes}</span>}
                </span>
                <Badge tone={d.status === 'abierta' ? 'bad' : 'ok'} dot>
                  {d.status === 'abierta' ? 'Abierta' : 'Resuelta'}
                </Badge>
              </a>
            )
          })}
        </div>
      ) : (
        <Empty icon={AlertTriangle} title="Sin discrepancias" body="Las cantidades fresadas coinciden con las autorizadas." />
      )}
      <ManualDiscrepancyModal open={open} onClose={() => setOpen(false)} orderId={o.id} />
    </Card>
  )
}
