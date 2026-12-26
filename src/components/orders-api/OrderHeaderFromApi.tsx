// ===== Cabecera de la orden: estados, cliente, avance y cantidades =====
import { ArrowLeftRight, Ban, CircleAlert, ScanLine } from 'lucide-react'
import { useIsAdmin } from '../../auth/role'
import { go } from '../../store/store'
import { Badge, Button, Progress, Stat } from '../ui'
import { fdate } from '../../domain/labels'
import { AREA_LABEL } from '../../domain/orderListApi'
import { otherArea, procedureSummary } from '../../domain/orderDetailApi'
import { ORDER_VERIFICATION_LABEL, ORDER_VERIFICATION_TONE, verifyPath } from '../../domain/verificationApi'
import { useVerificationStatusQuery } from '../../services/queries/verification'
import type { OrderApi } from '../../services/queries/orders'
import type { OrderDialog } from './OrderModals'

export function OrderHeaderFromApi({ o, onDialog }: { o: OrderApi; onDialog: (d: OrderDialog) => void }) {
  const isAdmin = useIsAdmin()
  const sum = procedureSummary(o.procedures)
  const waiting = [sum.quoting && `${sum.quoting} pieza(s) en cotización`, sum.rejected && `${sum.rejected} rechazada(s)`].filter(Boolean).join(' · ')
  return (
    <div className="card mb-4 p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Orden {o.number}</h1>
            {o.priority === 'PRIME' && <Badge tone="brand">Prime</Badge>}
            {o.pendingQuote && <Badge tone="warn">Cotización pendiente</Badge>}
            {isAdmin && <VerificationBadge orderId={o.id} />}
          </div>
          <p className="mt-1 text-sm font-semibold">{o.client}</p>
          <p className="mt-0.5 text-xs text-ink-3">
            Recibida el {fdate(o.receivedAt)} · Compromiso {fdate(o.dueDate)} · Área: {AREA_LABEL[o.area]}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {!o.cancellation && (
            <>
              <Button icon={CircleAlert} onClick={() => onDialog('missing')}>
                Falta información
              </Button>
              <Button icon={Ban} onClick={() => onDialog('cancel')}>
                Cancelar orden
              </Button>
            </>
          )}
          {isAdmin && (
            <>
              <Button icon={ArrowLeftRight} onClick={() => onDialog('area')}>
                Cambiar a {AREA_LABEL[otherArea(o.area)].toLowerCase()}
              </Button>
              {sum.authorized > 0 && (
                <Button variant="primary" icon={ScanLine} onClick={() => go(verifyPath(o.id))}>
                  Verificar fresados
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      {isAdmin ? (
        <Milling orderId={o.id} requested={sum.requested} authorized={sum.authorized} />
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:max-w-xs">
          <Stat label="Solicitadas" value={sum.requested} />
          <Stat label="Autorizadas" value={sum.authorized} />
        </div>
      )}
      {waiting && <p className="mt-2 text-xs text-warn">{waiting}</p>}
    </div>
  )
}

function VerificationBadge({ orderId }: { orderId: string }) {
  const status = useVerificationStatusQuery(orderId).data?.status
  return status ? <Badge tone={ORDER_VERIFICATION_TONE[status]}>{ORDER_VERIFICATION_LABEL[status]}</Badge> : null
}

/** Avance de la verificación y piezas: las físicas incluyen las rehechas. */
function Milling({ orderId, requested, authorized }: { orderId: string; requested: number; authorized: number }) {
  const status = useVerificationStatusQuery(orderId).data
  const p = status?.progress
  const complete = status?.status === 'COMPLETE'
  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
      <div>
        <div className="mb-1.5 flex justify-between text-xs">
          <span className="font-semibold text-ink-2">Progreso de verificación</span>
          {p && (
            <span className="text-ink-3">
              {p.verifiedLines} de {p.totalLines} trabajos · {p.percent}%
            </span>
          )}
        </div>
        <Progress value={p?.percent ?? 0} tone={complete ? 'ok' : status?.status === 'DISCREPANCIES' ? 'bad' : 'brand'} className="h-2" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[460px]">
        <Stat label="Solicitadas" value={requested} />
        <Stat label="Autorizadas" value={authorized} />
        <Stat label="Válidas" value={p?.valid ?? '—'} tone={complete ? 'ok' : undefined} />
        <Stat label="Físicas" value={p?.physical ?? '—'} />
      </div>
    </div>
  )
}
