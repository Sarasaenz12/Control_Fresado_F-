import { ScanLine, CloudUpload } from 'lucide-react'
import type { Order } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Badge, Button, Progress, Stat } from '../ui'
import { PayBadge, VerifBadge, clientOf, nm, patientName } from '../domain'
import { orderProgress, orderStatus } from '../../domain/rules'
import { ORIGIN_LABEL, fdate } from '../../domain/labels'
import { canVerifyOrder, progressTone } from '../../domain/orderDetail'

/** Cabecera de la orden: estados, paciente y cliente, progreso de verificación y cantidades. */
export function OrderHeader({ o }: { o: Order }) {
  const { s } = useApp()
  const st = orderStatus(s, o)
  const p = orderProgress(s, o)
  const client = clientOf(s, o.client)
  return (
    <div className="card mb-4 p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Orden {o.id}</h1>
            <VerifBadge s={st} />
            <PayBadge s={o.payment} />
            {o.pendingSync && (
              <Badge tone="warn">
                <CloudUpload className="h-3 w-3" />
                Pendiente de sincronizar
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-2">
            <b className="text-ink">{patientName(s, o.patient)}</b> · {client?.name} · {client?.clinic}
          </p>
          <p className="mt-0.5 text-xs text-ink-3">
            Creada el {fdate(o.createdAt)} · Origen: {ORIGIN_LABEL[o.origin]} · Área: {nm(s.catalogs.areas, client?.area)}
          </p>
        </div>
        <div className="flex gap-2">
          {canVerifyOrder(s, o) && (
            <Button variant="primary" size="lg" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar`)} className="flex-1 lg:flex-none">
              Verificar fresados
            </Button>
          )}
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-semibold text-ink-2">Progreso de verificación</span>
            <span className="text-ink-3">
              {p.verifiedLines} de {p.totalLines} procedimientos fresables · {p.pct}%
            </span>
          </div>
          <Progress value={p.pct} tone={progressTone(st)} className="h-2" />
          {p.quoting > 0 && (
            <p className="mt-2 text-xs text-warn">{p.quoting} procedimiento(s) pendientes de cotización: la orden no puede completarse hasta resolverlos.</p>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2 lg:w-[460px]">
          <Stat label="Solicitadas" value={p.requested} />
          <Stat label="Autorizadas" value={p.authorized} />
          <Stat label="Válidas" value={p.valid} tone={p.valid === p.authorized && p.authorized ? 'ok' : undefined} />
          <Stat label="Físicas" value={p.physical} />
        </div>
      </div>
    </div>
  )
}
