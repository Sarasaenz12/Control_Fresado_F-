import { useState } from 'react'
import { FileDrop } from '../../components/FileDrop'
import { useSubmit } from '../../components/useSubmit'
import type { MyOrder } from '../../domain/myOrders'
import { canSendReceipt, RECEIPT_ACCEPT, receiptProblem, receiptStatus } from '../../domain/receipts'
import type { OrdersService } from '../../services/ordersService'

/** El comprobante de un pago. No descuenta nada todavía: VANTIA lo revisa y anota el pago. */
export function ReceiptBox({ order, service, onChange }: { order: MyOrder; service: OrdersService; onChange: () => void }) {
  const [problem, setProblem] = useState<string | null>(null)
  const { busy, error, run } = useSubmit()
  const open = canSendReceipt(order)
  if (!open && order.receipts.length === 0) return null
  const send = ([file]: File[]) => {
    const wrong = receiptProblem(file)
    setProblem(wrong)
    if (!wrong)
      void run(async () => {
        await service.sendReceipt(order.id, file)
        onChange()
      })
  }
  return (
    <section className="box" aria-labelledby="receipts">
      <h2 id="receipts">Comprobante de pago</h2>
      {open && <p className="help">¿Ya pagaste? Súbelo aquí. VANTIA lo revisa y tu pago sale en esta página.</p>}
      {order.receipts.length > 0 && (
        <ul className="receipts" aria-label="Comprobantes que enviaste">
          {order.receipts.map((receipt) => (
            <li key={receipt.id} data-rejected={receipt.rejection ? true : undefined}>
              <strong>{receipt.name}</strong>
              <span>{receiptStatus(receipt)}</span>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <FileDrop
          title="Subir comprobante"
          hint="PDF o foto · hasta 5 MB"
          accept={RECEIPT_ACCEPT}
          multiple={false}
          rejected={[problem ?? error].filter((p) => p !== null)}
          disabled={busy}
          onFiles={send}
        />
      )}
      <p className="uploading" role="status">
        {busy && 'Subiendo tu comprobante…'}
      </p>
    </section>
  )
}
