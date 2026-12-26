// ===== Avisos de la orden =====
// Por revisar (con lo entregado que se puede devolver a producción), cancelada y qué información le falta.
import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Alert, Button } from '../ui'
import { errorMessage } from '../QueryState'
import { fdate } from '../../domain/labels'
import { ReopenWorkModal } from '../production-api'
import { useClearMissingInfo, useOrderTrackingQuery, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

/**
 * Avisa que la orden está por revisar, y deja devolver a producción lo entregado por error: al entregarse completa, la
 * orden ya no está en el tablero.
 */
export function StageNotice({ o }: { o: OrderApi }) {
  const tracking = useOrderTrackingQuery(o.id).data
  const [reopening, setReopening] = useState<ProcedureApi | null>(null)
  if (!tracking || tracking.stage === 'PENDING' || o.cancellation) return null
  const delivered = o.procedures.filter((p) => tracking.procedures.some((t) => t.procedureId === p.id && t.delivered))
  return (
    <div className="mb-4 space-y-2">
      {tracking.stage === 'REVIEW' && (
        <Alert tone="info">
          <b>Por revisar:</b> ya se entregó. Asocia el disco de cada trabajo con «Verificar fresados»; cuando todas las piezas tengan disco, queda solo en el
          historial.
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        {delivered.map((p) => (
          <Button key={p.id} size="sm" variant="ghost" icon={RotateCcw} onClick={() => setReopening(p)}>
            Devolver a producción: {p.workType}
          </Button>
        ))}
      </div>
      {reopening && (
        <ReopenWorkModal
          card={{ orderId: o.id, orderNumber: o.number, procedureId: reopening.id, workType: reopening.workType }}
          to="READY"
          onClose={() => setReopening(null)}
        />
      )}
    </div>
  )
}

/** Avisos del estado de la orden completa: cancelada (con motivo y botón para reabrir) y qué le falta. */
export function StatusNotices({ o, onEdit, onReopen }: { o: OrderApi; onEdit: () => void; onReopen: () => void }) {
  const clear = useClearMissingInfo()
  if (!o.cancellation && !o.missingInfo) return null
  return (
    <div className="mb-4 space-y-2">
      {o.cancellation && (
        <Alert tone="bad">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <b>Orden cancelada</b> el {fdate(o.cancellation.at)}: <span>{o.cancellation.reason}</span>. Sus trabajos no están en el tablero ni cuentan en la
              producción.
            </p>
            <Button size="sm" icon={RotateCcw} onClick={onReopen}>
              Reabrir orden
            </Button>
          </div>
        </Alert>
      )}
      {o.missingInfo && (
        <Alert tone="warn">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <b>Falta información:</b> <span>{o.missingInfo}</span>
            </p>
            <div className="flex gap-1.5">
              {!o.cancellation && (
                <Button size="sm" variant="ghost" onClick={onEdit}>
                  Editar
                </Button>
              )}
              <Button size="sm" loading={clear.isPending} disabled={clear.isPending} onClick={() => clear.mutate({ id: o.id })}>
                Quitar aviso
              </Button>
            </div>
          </div>
          {clear.isError && <p className="mt-1 text-sm">{errorMessage(clear.error)}</p>}
        </Alert>
      )}
    </div>
  )
}
