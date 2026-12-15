import type { AppState, Order } from '../../models/types'
import { go } from '../../store/store'
import { Badge, Button } from '../ui'
import { DiscChip, PayBadge, VerifBadge, clientName, patientName } from '../domain'
import { orderProgress, orderStatus } from '../../domain/rules'
import { fdate } from '../../domain/labels'

export function OrderActions({ o, s }: { o: Order; s: AppState }) {
  const st = orderStatus(s, o)
  const canVerify = st === 'pendiente' || st === 'parcial' || st === 'discrepancias'
  return (
    <div className="flex justify-end gap-1">
      {canVerify && (
        <Button
          size="sm"
          variant="accent"
          onClick={(e) => {
            e.stopPropagation()
            go(`/ordenes/${o.id}/verificar`)
          }}
        >
          Verificar
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={(e) => {
          e.stopPropagation()
          go('/ordenes/' + o.id)
        }}
      >
        Abrir
      </Button>
    </div>
  )
}

export function OrderCard({ o, s }: { o: Order; s: AppState }) {
  const p = orderProgress(s, o)
  const st = orderStatus(s, o)
  const discs = [...new Set(s.records.filter((r) => r.orderId === o.id && !r.voided).map((r) => r.discId))]
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-bold text-brand">{o.id}</span>
        <VerifBadge s={st} />
      </div>
      <p className="mt-1 text-sm font-semibold">{patientName(s, o.patient)}</p>
      <p className="text-xs text-ink-3">
        {clientName(s, o.client)} · {fdate(o.createdAt)}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <PayBadge s={o.payment} />
        <Badge tone="brand">
          {p.valid}/{p.authorized} fresadas
        </Badge>
        {p.quoting > 0 && <Badge tone="warn">{p.quoting} en cotización</Badge>}
        {discs.slice(0, 2).map((d) => (
          <DiscChip key={d} s={s} id={d} />
        ))}
      </div>
      {(st === 'pendiente' || st === 'parcial' || st === 'discrepancias') && (
        <Button
          size="md"
          variant="accent"
          className="mt-3 w-full"
          onClick={(e) => {
            e.stopPropagation()
            go(`/ordenes/${o.id}/verificar`)
          }}
        >
          Verificar fresados
        </Button>
      )}
    </div>
  )
}
