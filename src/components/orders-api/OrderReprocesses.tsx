// ===== Reprocesos de la orden: los que hay y registrar uno nuevo =====
import { useState } from 'react'
import { Plus, RotateCcw, Undo2 } from 'lucide-react'
import { Button, Card, cx } from '../ui'
import { QueryState } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { discTag } from '../../domain/verificationApi'
import { useReprocessesQuery, useVerificationsQuery, useVerificationStatusQuery, type ReprocessApi } from '../../services/queries/verification'
import { useDiscCatalog } from './DiscPickerFromApi'
import { ReprocessModal } from './ReprocessModal'
import { Reverted, RevertReprocessModal } from './RevertModals'

export function OrderReprocesses({ orderId }: { orderId: string }) {
  const query = useReprocessesQuery(orderId)
  const lines = useVerificationStatusQuery(orderId).data?.lines ?? []
  const milled = (useVerificationsQuery(orderId).data ?? []).some((v) => v.revertedAt === null)
  const { byId } = useDiscCatalog()
  const [adding, setAdding] = useState(false)
  const [reverting, setReverting] = useState<ReprocessApi | null>(null)
  return (
    <Card title="Reprocesos" icon={RotateCcw} pad={false}>
      <QueryState
        query={query}
        isEmpty={(r) => !r.length}
        loadingLabel="Cargando reprocesos…"
        emptyTitle="Sin reprocesos"
        emptyBody={milled ? 'Si una pieza se volvió a fresar, regístrala aquí.' : 'Primero verifica el fresado: un reproceso repite uno ya registrado.'}
      >
        {(rows) => (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div className={cx(r.revertedAt && 'text-ink-3 line-through')}>
                  <p className="font-semibold">
                    {lines.find((l) => l.procedureId === r.procedureId)?.workType} · {r.pieces} pieza(s) con {discTag(byId.get(r.discId))}
                  </p>
                  <p className="text-xs text-ink-3">
                    {r.reason} · {fdatetime(r.createdAt)}
                  </p>
                </div>
                {r.revertedAt ? (
                  <Reverted reason={r.revertReason} />
                ) : (
                  <Button size="sm" variant="ghost" icon={Undo2} onClick={() => setReverting(r)} aria-label={`Revertir reproceso ${r.reason}`}>
                    Revertir
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      <div className="border-t border-line p-3">
        <Button size="sm" icon={Plus} disabled={!milled} onClick={() => setAdding(true)}>
          Registrar reproceso
        </Button>
      </div>
      {adding && <ReprocessModal orderId={orderId} onClose={() => setAdding(false)} />}
      {reverting && (
        <RevertReprocessModal
          orderId={orderId}
          id={reverting.id}
          title={`Revertir reproceso ${discTag(byId.get(reverting.discId))} · ${reverting.pieces} pieza(s)`}
          onClose={() => setReverting(null)}
        />
      )}
    </Card>
  )
}
