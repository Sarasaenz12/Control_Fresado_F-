import { useState } from 'react'
import { RotateCcw, Plus, Layers } from 'lucide-react'
import type { Order } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Badge, Button, Card, Empty, cx } from '../ui'
import { DiscChip, nm, procName } from '../domain'
import { MillingAuthBadge, ReprocessModal } from '../editors'
import { validQty } from '../../domain/rules'
import { fdate } from '../../domain/labels'
import { discLabelById } from '../../domain/inventory'
import { REPROCESS_RESULT, orderReprocesses } from '../../domain/orderDetail'

/** Reprocesos de la orden: disco original, disco del reproceso, autorización y resultado. */
export function ReprocessesTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const list = orderReprocesses(s, o.id)
  const canAdd = o.lines.some((l) => validQty(s, l) > 0)
  return (
    <Card
      title="Reprocesos"
      icon={Layers}
      action={
        canAdd ? (
          <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
            Registrar reproceso
          </Button>
        ) : undefined
      }
    >
      {list.length ? (
        <div className="space-y-2">
          {list.map((r) => {
            const l = o.lines.find((x) => x.id === r.lineId)
            return (
              <div key={r.id} className={cx('flex flex-wrap items-center gap-3 rounded-xl border border-line p-3', r.voided && 'opacity-50')}>
                <RotateCcw className="h-5 w-5 text-warn" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {r.qty} × {l ? procName(s, l.procedure) : ''} · {nm(s.catalogs.reasons, r.reason)}
                  </span>
                  <span className="block text-xs text-ink-3">
                    {fdate(r.date)} · original {r.originalDiscId ? discLabelById(s, r.originalDiscId) : 'no indicado'} → reproceso {discLabelById(s, r.discId)}
                    {r.notes ? ' · ' + r.notes : ''}
                  </span>
                </span>
                {r.originalDiscId && <DiscChip s={s} id={r.originalDiscId} onClick={() => go('/discos/' + r.originalDiscId)} />}
                <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
                <MillingAuthBadge r={r} />
                <Badge tone={REPROCESS_RESULT[r.result].tone}>{REPROCESS_RESULT[r.result].label}</Badge>
              </div>
            )
          })}
        </div>
      ) : (
        <Empty
          icon={RotateCcw}
          title="Sin reprocesos"
          body={canAdd ? 'Registra un reproceso si algún trabajo debió fresarse nuevamente.' : 'Podrás registrar reprocesos cuando haya fresados verificados.'}
        />
      )}
      <ReprocessModal open={open} onClose={() => setOpen(false)} orderId={o.id} />
    </Card>
  )
}
