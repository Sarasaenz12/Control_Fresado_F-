import { CheckCircle2, AlertTriangle } from 'lucide-react'
import type { Order, OrderLine } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Button, cx } from '../ui'
import { VerifBadge, procName } from '../domain'
import { isMillable, lineStatus, orderStatus } from '../../domain/rules'

/** Pantalla final: resultado del procedimiento, estado de la orden y siguiente paso. */
export function DoneScreen({ order, line, qty, onNext }: { order: Order; line: OrderLine; qty: number; onNext: (l: OrderLine) => void }) {
  const { s } = useApp()
  const o = s.orders.find((x) => x.id === order.id)!
  const st = orderStatus(s, o)
  const lst = lineStatus(
    s,
    o.lines.find((l) => l.id === line.id)!,
  )
  const next = o.lines.filter((l) => isMillable(s, l) && lineStatus(s, l) === 'pendiente')
  return (
    <div className="mx-auto max-w-lg py-6 text-center anim-in">
      <span className={cx('mx-auto flex h-16 w-16 items-center justify-center rounded-full', lst === 'verificado' ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
        {lst === 'verificado' ? <CheckCircle2 className="h-9 w-9" /> : <AlertTriangle className="h-9 w-9" />}
      </span>
      <h2 className="mt-4 text-xl font-semibold">{lst === 'verificado' ? 'Procedimiento verificado' : 'Verificación registrada con discrepancia'}</h2>
      <p className="mt-1 text-sm text-ink-2">
        {qty} × {procName(s, line.procedure)} · Orden {o.id}
      </p>
      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="text-sm text-ink-2">Estado de la orden:</span>
        <VerifBadge s={st} />
      </div>
      {o.lines.some((l) => l.authStatus === 'pendiente_cotizacion') && (
        <p className="mt-2 text-xs text-warn">La orden permanece parcialmente completa mientras existan procedimientos pendientes de cotización.</p>
      )}
      <div className="mt-6 space-y-2">
        {next.map((l) => (
          <Button key={l.id} variant="primary" size="lg" className="w-full" onClick={() => onNext(l)}>
            Verificar {procName(s, l.procedure)} ({l.authorized})
          </Button>
        ))}
        {lst === 'discrepancia' && (
          <Button size="lg" className="w-full" onClick={() => go('/discrepancias')}>
            Ver discrepancias
          </Button>
        )}
        <Button size="lg" className="w-full" onClick={() => go('/ordenes/' + o.id)}>
          Volver a la orden
        </Button>
        <Button size="lg" variant="ghost" className="w-full" onClick={() => go('/ordenes?estado=pendiente')}>
          Siguiente orden pendiente
        </Button>
      </div>
    </div>
  )
}
