// ===== Pagos de la orden: saldo, avisos y abonos =====
// Los llevan Camila y Leidy. Lo que falta por pagar se avisa y no frena nada.
import { useRef, useState } from 'react'
import { Ban, Download, Plus, Upload } from 'lucide-react'
import { Alert, Badge, Button, Card, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate } from '../../domain/labels'
import { ATTACHMENT_ACCEPT, attachmentError } from '../../domain/intakeAttachmentApi'
import { formatPrice } from '../../domain/productsApi'
import { canPay, dueText, lacksReceipt, paymentDetail, paymentNotice, type PaymentApi } from '../../domain/paymentsApi'
import { saveBlob } from '../../services/download'
import type { OrderApi } from '../../services/queries/orders'
import { downloadReceipt, usePaymentsQuery, useUploadReceipt } from '../../services/queries/payments'
import { ClientReceipts } from './ClientReceipts'
import { PaymentBadge } from './PaymentBadge'
import { PaymentModal, VoidPaymentModal } from './PaymentModals'

export function OrderPayments({ o }: { o: OrderApi }) {
  const query = usePaymentsQuery(o.id)
  const [paying, setPaying] = useState(false)
  const [voiding, setVoiding] = useState<PaymentApi | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const notice = paymentNotice(o)
  return (
    <div role="region" aria-label="Pagos de la orden">
      <Card title="Pagos">
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-3 gap-2">
            <Figure label="Pagado" value={formatPrice(o.balance.paid)} />
            <Figure label="Saldo" value={dueText(o)} />
            <div>
              <dt className="text-xs text-ink-3">Estado</dt>
              <dd className="mt-0.5">
                <PaymentBadge status={o.paymentStatus} />
              </dd>
            </div>
          </dl>
          {notice && <Alert tone={o.balance.toReturn > 0 ? 'bad' : 'warn'}>{notice}</Alert>}
          {problem && <Alert tone="bad">{problem}</Alert>}
          <ClientReceipts o={o} />
          <QueryState
            query={query}
            isEmpty={(list) => !list.length}
            loadingLabel="Cargando abonos…"
            emptyTitle="Sin abonos"
            emptyBody="Los que anotes salen aquí."
          >
            {(list) => (
              <ul className="divide-y divide-line border-t border-line">
                {list.map((p) => (
                  <PaymentRow key={p.id} orderId={o.id} p={p} onVoid={() => setVoiding(p)} onProblem={setProblem} />
                ))}
              </ul>
            )}
          </QueryState>
          {canPay(o) && (
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setPaying(true)}>
              Anotar abono
            </Button>
          )}
        </div>
      </Card>
      {paying && <PaymentModal o={o} onClose={() => setPaying(false)} />}
      {voiding && <VoidPaymentModal orderId={o.id} payment={voiding} onClose={() => setVoiding(null)} />}
    </div>
  )
}

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-ink-3">{label}</dt>
    <dd className="text-base font-semibold">{value}</dd>
  </div>
)

interface RowProps {
  orderId: string
  p: PaymentApi
  onVoid: () => void
  onProblem: (message: string | null) => void
}

function PaymentRow({ orderId, p, onVoid, onProblem }: RowProps) {
  const input = useRef<HTMLInputElement>(null)
  const upload = useUploadReceipt()
  const amount = formatPrice(p.amount)
  const attach = (file: File) => {
    const error = attachmentError(file)
    onProblem(error)
    if (!error) upload.mutate({ orderId, paymentId: p.id, file }, { onError: (e) => onProblem(errorMessage(e)) })
  }
  const download = () => {
    onProblem(null)
    downloadReceipt(orderId, p.id)
      .then((blob) => saveBlob(blob, p.receipt!.name))
      .catch((e: unknown) => onProblem(errorMessage(e)))
  }
  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <b className={cx(p.voided && 'text-ink-3 line-through')}>{amount}</b>
        {p.voided && <Badge tone="bad">Anulado</Badge>}
        {lacksReceipt(p) && <Badge tone="warn">Sin comprobante</Badge>}
        <span className="ml-auto flex flex-wrap gap-1">
          {p.receipt && (
            <Button
              size="sm"
              variant="ghost"
              icon={Download}
              onClick={download}
              aria-label={`Descargar comprobante de ${amount}`}
              title="Descargar comprobante"
            />
          )}
          {!p.voided && (
            <>
              <Button
                size="sm"
                variant="ghost"
                icon={Upload}
                loading={upload.isPending}
                onClick={() => input.current?.click()}
                aria-label={`${p.receipt ? 'Cambiar' : 'Subir'} comprobante de ${amount}`}
                title={p.receipt ? 'Cambiar comprobante' : 'Subir comprobante'}
              />
              <input
                ref={input}
                type="file"
                className="hidden"
                aria-label={`Archivo del comprobante de ${amount}`}
                accept={ATTACHMENT_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = '' // permite volver a elegir el mismo archivo
                  if (file) attach(file)
                }}
              />
              <Button size="sm" variant="ghost" icon={Ban} onClick={onVoid} aria-label={`Anular abono de ${amount}`} title="Anular" />
            </>
          )}
        </span>
      </div>
      <p className="text-ink-2">{paymentDetail(p)}</p>
      <p className="text-xs text-ink-3">Lo anotó {p.createdBy}</p>
      {p.voided && (
        <p className="text-xs text-bad">
          Anulado por {p.voided.by} el {fdate(p.voided.at)}: {p.voided.reason}
        </p>
      )}
    </li>
  )
}
