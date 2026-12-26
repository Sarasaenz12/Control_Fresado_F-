// ===== Discrepancias de la orden: trabajos con piezas de menos o de más =====
// Se calculan al momento: al registrar lo que falta, o revertir lo que sobra, desaparecen solas.
import { AlertTriangle, ScanLine } from 'lucide-react'
import { go } from '../../store/store'
import { Badge, Button, Card } from '../ui'
import { QueryState } from '../QueryState'
import { differenceText, verifyPath } from '../../domain/verificationApi'
import { useVerificationStatusQuery, type VerificationStatusApi } from '../../services/queries/verification'

const withDifference = (s: VerificationStatusApi) => s.lines.filter((l) => l.status === 'DISCREPANCY')

export function OrderDiscrepancies({ orderId, onReview }: { orderId: string; onReview: () => void }) {
  return (
    <Card title="Discrepancias" icon={AlertTriangle} pad={false}>
      <QueryState
        query={useVerificationStatusQuery(orderId)}
        isEmpty={(s) => !withDifference(s).length}
        loadingLabel="Cargando discrepancias…"
        emptyTitle="Sin discrepancias"
        emptyBody="Aparecen cuando las piezas fresadas no son las mismas que las autorizadas."
      >
        {(s) => (
          <ul className="divide-y divide-line">
            {withDifference(s).map((l) => (
              <li key={l.procedureId} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="flex items-center gap-2 font-semibold">
                    {l.workType} <Badge tone="bad">{differenceText(l.difference)}</Badge>
                  </p>
                  <p className="text-xs text-ink-3">
                    Autorizadas {l.requested} · válidas {l.valid}
                    {l.difference > 0 && ' · revierte el registro que sobra'}
                  </p>
                </div>
                {l.difference < 0 ? (
                  <Button size="sm" icon={ScanLine} onClick={() => go(verifyPath(orderId, l.procedureId))}>
                    Verificar lo que falta
                  </Button>
                ) : (
                  <Button size="sm" onClick={onReview}>
                    Ver los registros
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Card>
  )
}
