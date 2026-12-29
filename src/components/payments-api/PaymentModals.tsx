// ===== Anotar y anular un abono =====
// Un abono no se corrige: si quedó mal se anula con su motivo y se anota otra vez.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select, cx } from '../ui'
import { errorMessage } from '../QueryState'
import { today } from '../../domain/labels'
import { ATTACHMENT_ACCEPT, attachmentError } from '../../domain/intakeAttachmentApi'
import { formatPrice } from '../../domain/productsApi'
import {
  amountOptions,
  paymentBody,
  paymentDetail,
  PAYMENT_METHOD_LABEL,
  reasonError,
  type AmountOption,
  type ClientReceiptApi,
  type PaymentApi,
  type PaymentDraft,
  type PaymentErrors,
  type PaymentMethodApi,
} from '../../domain/paymentsApi'
import type { OrderApi } from '../../services/queries/orders'
import { useRejectClientReceipt, useSavePayment, useVoidPayment } from '../../services/queries/payments'

const amountText = (o?: AmountOption) => (o?.amount ? formatPrice(o.amount).slice(1) : '')

/** `receipt`: el comprobante que subió el cliente; queda como el del abono. */
export function PaymentModal({ o, receipt, onClose }: { o: OrderApi; receipt?: ClientReceiptApi; onClose: () => void }) {
  const { toast } = useApp()
  const options = amountOptions(o.balance)
  const [choice, setChoice] = useState(options[0])
  const [draft, setDraft] = useState<PaymentDraft>({ amount: amountText(options[0]), paidOn: today(), method: 'TRANSFER', reference: '' })
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<PaymentErrors>({})
  const mutation = useSavePayment()
  const set = (p: Partial<PaymentDraft>) => setDraft((d) => ({ ...d, ...p }))
  const fileError = file ? attachmentError(file) : null
  const pick = (option: AmountOption) => {
    setChoice(option)
    set({ amount: amountText(option) })
  }
  const save = () => {
    const r = paymentBody(draft, o.balance, today())
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok || fileError) return
    mutation.mutate(
      { orderId: o.id, body: { ...r.body, ...(receipt && { clientReceiptId: receipt.id }) }, file },
      {
        onSuccess: ({ receiptError }) => {
          toast(
            receiptError
              ? { tone: 'warn', title: 'El abono quedó anotado, pero sin comprobante', body: `${errorMessage(receiptError)} Súbelo desde la orden.` }
              : { tone: 'ok', title: `Abono de ${formatPrice(r.body.amount)} en la orden ${o.number}` },
          )
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Abonar a la orden ${o.number}`}
      subtitle={`${o.client} · total ${formatPrice(o.pricing.total)} · pagado ${formatPrice(o.balance.paid)}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar abono
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        {!o.balance.totalIsFinal && <Alert tone="warn">Hay trabajos sin precio: la orden queda como pagada cuando todos lo tengan.</Alert>}
        {options.length > 1 && (
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="sr-only">Cuánto abona</legend>
            {options.map((x) => (
              <label
                key={x.value}
                className={cx('flex cursor-pointer items-center gap-2 rounded-xl border p-3', choice?.value === x.value ? 'border-brand' : 'border-line')}
              >
                <input type="radio" name="payment-amount" aria-label={x.label} checked={choice?.value === x.value} onChange={() => pick(x)} />
                <span>
                  <b>{x.label}</b>
                  <span className="block text-ink-3">{x.amount === null ? 'Lo escribes' : formatPrice(x.amount)}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <Field label="Valor en pesos" error={errors.amount} required>
          <input
            aria-label="Valor en pesos"
            className="input"
            inputMode="numeric"
            placeholder="150.000"
            value={draft.amount}
            readOnly={choice?.amount !== null}
            onChange={(e) => set({ amount: e.target.value })}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Día en que pagó" error={errors.paidOn} required>
            <input
              aria-label="Día en que pagó"
              type="date"
              className="input"
              max={today()}
              value={draft.paidOn}
              onChange={(e) => set({ paidOn: e.target.value })}
            />
          </Field>
          <Field label="Forma de pago" required>
            <Select
              aria-label="Forma de pago"
              value={draft.method}
              onChange={(v) => set({ method: v as PaymentMethodApi })}
              options={Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </Field>
        </div>
        <Field
          label={draft.method === 'OTHER' ? '¿Cómo pagó?' : 'Referencia'}
          hint={draft.method === 'OTHER' ? undefined : 'Opcional: Nequi, banco o número del comprobante.'}
          error={errors.reference}
          required={draft.method === 'OTHER'}
        >
          <input aria-label="Referencia" className="input" maxLength={120} value={draft.reference} onChange={(e) => set({ reference: e.target.value })} />
        </Field>
        {receipt ? (
          <p>
            Queda con el comprobante del cliente: <b className="break-all">{receipt.name}</b>
          </p>
        ) : (
          <Field label="Comprobante" hint="Opcional: foto o PDF. También lo puedes subir después." error={fileError ?? undefined}>
            <input aria-label="Comprobante" type="file" className="input" accept={ATTACHMENT_ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        )}
      </div>
    </Modal>
  )
}

interface ReasonModalProps {
  title: string
  subtitle: string
  explanation: string
  action: string
  mutation: { isPending: boolean; isError: boolean; error: unknown }
  onSave: (reason: string) => void
  onClose: () => void
}

function ReasonModal({ title, subtitle, explanation, action, mutation, onSave, onClose }: ReasonModalProps) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const save = () => {
    const problem = reasonError(reason)
    setError(problem ?? undefined)
    if (!problem) onSave(reason.trim())
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <Button onClick={onClose}>Volver</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            {action}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <p>{explanation}</p>
        <Field label="Motivo" error={error} required>
          <input aria-label="Motivo" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function VoidPaymentModal({ orderId, payment, onClose }: { orderId: string; payment: PaymentApi; onClose: () => void }) {
  const { toast } = useApp()
  const mutation = useVoidPayment()
  const done = () => {
    toast({ tone: 'ok', title: `Abono de ${formatPrice(payment.amount)} anulado` })
    onClose()
  }
  return (
    <ReasonModal
      title={`Anular el abono de ${formatPrice(payment.amount)}`}
      subtitle={paymentDetail(payment)}
      explanation="Deja de sumar en la orden, pero sigue a la vista tachado, con quién lo anuló y por qué."
      action="Anular abono"
      mutation={mutation}
      onSave={(reason) => mutation.mutate({ orderId, paymentId: payment.id, reason }, { onSuccess: done })}
      onClose={onClose}
    />
  )
}

export function RejectReceiptModal({ orderId, receipt, onClose }: { orderId: string; receipt: ClientReceiptApi; onClose: () => void }) {
  const { toast } = useApp()
  const mutation = useRejectClientReceipt()
  const done = () => {
    toast({ tone: 'ok', title: 'El cliente ya puede ver por qué no sirvió' })
    onClose()
  }
  return (
    <ReasonModal
      title="Este comprobante no sirve"
      subtitle={receipt.name}
      explanation="El cliente lee este motivo en «Mis pedidos» y puede subir otro."
      action="Guardar motivo"
      mutation={mutation}
      onSave={(reason) => mutation.mutate({ orderId, receiptId: receipt.id, reason }, { onSuccess: done })}
      onClose={onClose}
    />
  )
}
