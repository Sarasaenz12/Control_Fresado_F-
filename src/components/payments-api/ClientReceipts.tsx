// ===== Comprobantes que subió el cliente =====
// No son abonos: se miran y, si sirven, se anota el abono con ellos; si no, se dice por qué.
import { useState } from 'react'
import { Ban, Download, Plus } from 'lucide-react'
import { Alert, Button } from '../ui'
import { errorMessage } from '../QueryState'
import { fdate } from '../../domain/labels'
import { canPay, type ClientReceiptApi } from '../../domain/paymentsApi'
import { saveBlob } from '../../services/download'
import type { OrderApi } from '../../services/queries/orders'
import { downloadClientReceipt, useClientReceiptsQuery } from '../../services/queries/payments'
import { PaymentModal, RejectReceiptModal } from './PaymentModals'

export function ClientReceipts({ o }: { o: OrderApi }) {
  const query = useClientReceiptsQuery(o.id)
  const [reviewing, setReviewing] = useState<{ receipt: ClientReceiptApi; useful: boolean } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // El que ya se anotó está en su abono.
  const pending = query.data?.filter((r) => r.state !== 'RECORDED') ?? []
  const close = () => setReviewing(null)
  const download = (r: ClientReceiptApi) => {
    setProblem(null)
    downloadClientReceipt(o.id, r.id)
      .then((blob) => saveBlob(blob, r.name))
      .catch((e: unknown) => setProblem(errorMessage(e)))
  }
  if (query.isError) return <Alert tone="bad">No se pudo ver si el cliente subió comprobantes. {errorMessage(query.error)}</Alert>
  if (pending.length === 0) return null
  return (
    <section aria-label="Comprobantes del cliente" className="space-y-2 rounded-xl border border-line p-3">
      <h3 className="font-semibold">Comprobantes que subió el cliente</h3>
      {problem && <Alert tone="bad">{problem}</Alert>}
      <ul className="divide-y divide-line">
        {pending.map((r) => (
          <li key={r.id} className="space-y-1.5 py-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <b className="break-all">{r.name}</b>
                <p className="text-xs text-ink-3">Lo subió el {fdate(r.sentAt)}</p>
              </div>
              <Button size="sm" variant="ghost" icon={Download} onClick={() => download(r)} aria-label={`Descargar ${r.name}`} title="Descargar" />
            </div>
            {r.rejection ? (
              <p className="text-xs text-bad">
                {r.rejection.by} dijo que no sirve el {fdate(r.rejection.at)}: {r.rejection.reason}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {canPay(o) && (
                  <Button size="sm" variant="primary" icon={Plus} onClick={() => setReviewing({ receipt: r, useful: true })}>
                    Anotar este abono
                  </Button>
                )}
                <Button size="sm" icon={Ban} onClick={() => setReviewing({ receipt: r, useful: false })}>
                  No sirve
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {reviewing?.useful && <PaymentModal o={o} receipt={reviewing.receipt} onClose={close} />}
      {reviewing && !reviewing.useful && <RejectReceiptModal orderId={o.id} receipt={reviewing.receipt} onClose={close} />}
    </section>
  )
}
