// ===== Precio de la orden =====
// Lo ven Camila y Leidy; el técnico del laboratorio no entra a esta ficha. Las dos cotizan y corrigen la cantidad que se
// cobra, nunca el precio, que sale del catálogo el día en que se pidió. El descuento es solo de Camila.
import { useState } from 'react'
import { MessageSquare, Pencil, Tag, Trash2 } from 'lucide-react'
import { useIsAdmin } from '../../auth/role'
import { useApp } from '../../store/store'
import { Alert, Badge, Button, Card, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { discountBody, pricingNotice, unitsValue, workPriceText, type DiscountErrors } from '../../domain/orderPriceApi'
import { formatPrice } from '../../domain/productsApi'
import { QuoteAnswerModal, QuoteValueModal } from './QuoteModals'
import { useRemoveDiscount, useSetDiscount, useSetUnits, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

type Editing = { kind: 'discount' } | { kind: 'units' | 'quote' | 'answer'; work: ProcedureApi }

export function OrderPricing({ o }: { o: OrderApi }) {
  const isAdmin = useIsAdmin()
  const [editing, setEditing] = useState<Editing | null>(null)
  const removeDiscount = useRemoveDiscount()
  const { subtotal, prime, discount, total } = o.pricing
  const notice = pricingNotice(o.pricing)
  const canEdit = !o.cancellation
  const close = () => setEditing(null)
  return (
    <div role="region" aria-label="Precio de la orden">
      <Card title="Precio de la orden">
        <div className="space-y-3 text-sm">
          {removeDiscount.isError && <Alert tone="bad">{errorMessage(removeDiscount.error)}</Alert>}
          <ul className="divide-y divide-line">
            {o.procedures.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                <span>{p.workType}</span>
                {p.authorization === 'REJECTED' ? (
                  <span className="text-ink-3">Rechazado, no se cobra</span>
                ) : (
                  <span className="ml-auto flex items-center gap-1 font-medium">
                    {workPriceText(p.price)}
                    {canEdit && p.price.unitPrice !== null && p.quote !== 'NEEDS_VALUE' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Pencil}
                        onClick={() => setEditing({ kind: 'units', work: p })}
                        aria-label={`Corregir cantidad de ${p.workType}`}
                        title="Corregir cantidad"
                      />
                    )}
                  </span>
                )}
                {p.quote && <QuoteActions p={p} canEdit={canEdit} onEdit={(kind) => setEditing({ kind, work: p })} />}
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-line pt-3">
            {(prime > 0 || discount) && <Line label="Subtotal" value={formatPrice(subtotal)} />}
            {prime > 0 && <Line label="Recargo Prime (30 %)" value={formatPrice(prime)} />}
            {discount && <Line label={`Descuento: ${discount.reason}`} value={`−${formatPrice(discount.amount)}`} />}
            <div className="flex justify-between gap-3 pt-1 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(total)}</dd>
            </div>
          </dl>
          {notice && <Alert tone="warn">{notice}</Alert>}
          {isAdmin && canEdit && (discount || subtotal > 0) && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={Tag} onClick={() => setEditing({ kind: 'discount' })}>
                {discount ? 'Cambiar descuento' : 'Hacer un descuento'}
              </Button>
              {discount && (
                <Button size="sm" variant="ghost" icon={Trash2} loading={removeDiscount.isPending} onClick={() => removeDiscount.mutate({ id: o.id })}>
                  Quitar descuento
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>
      {editing?.kind === 'discount' && <DiscountModal o={o} onClose={close} />}
      {editing?.kind === 'units' && <UnitsModal o={o} work={editing.work} onClose={close} />}
      {editing?.kind === 'quote' && editing.work.quote && <QuoteValueModal o={o} work={editing.work} status={editing.work.quote} onClose={close} />}
      {editing?.kind === 'answer' && <QuoteAnswerModal o={o} work={editing.work} onClose={close} />}
    </div>
  )
}

/** En qué va la cotización de un trabajo y lo que se puede hacer con ella. */
function QuoteActions({ p, canEdit, onEdit }: { p: ProcedureApi; canEdit: boolean; onEdit: (kind: 'quote' | 'answer') => void }) {
  const waiting = p.quote === 'AWAITING_ANSWER'
  return (
    <span className="flex w-full flex-wrap items-center justify-end gap-2">
      {waiting && <Badge tone="warn">Esperando respuesta</Badge>}
      {p.quote === 'ACCEPTED' && <Badge tone="ok">Cotización aceptada</Badge>}
      {canEdit && (
        <>
          <Button
            size="sm"
            variant={p.quote === 'NEEDS_VALUE' ? undefined : 'ghost'}
            icon={Tag}
            onClick={() => onEdit('quote')}
            aria-label={`${p.quote === 'NEEDS_VALUE' ? 'Cotizar' : 'Cambiar valor de'} ${p.workType}`}
          >
            {p.quote === 'NEEDS_VALUE' ? 'Cotizar' : 'Cambiar valor'}
          </Button>
          {waiting && (
            <Button size="sm" icon={MessageSquare} onClick={() => onEdit('answer')} aria-label={`Anotar respuesta de ${p.workType}`}>
              Anotar respuesta
            </Button>
          )}
        </>
      )}
    </span>
  )
}

const Line = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-ink-3">{label}</dt>
    <dd className="whitespace-nowrap font-medium">{value}</dd>
  </div>
)

function UnitsModal({ o, work, onClose }: { o: OrderApi; work: ProcedureApi; onClose: () => void }) {
  const { toast } = useApp()
  const [value, setValue] = useState(String(work.price.units))
  const [error, setError] = useState<string>()
  const mutation = useSetUnits()
  const send = (units: number | null) =>
    mutation.mutate(
      { id: o.id, procedureId: work.id, units },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Cantidad corregida en ${work.workType}` })
          onClose()
        },
      },
    )
  const save = () => {
    const units = unitsValue(value)
    setError(units === null ? 'Escribe un número entero de 1 a 999.' : undefined)
    if (units !== null) send(units)
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Corregir la cantidad que se cobra"
      subtitle={`${work.workType} · orden ${o.number}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <p>
          {work.teeth ? `Vantia cobra uno por cada diente: ${work.teeth}.` : `La orden no dice los dientes: Vantia cobra uno por pieza (${work.pieces}).`} El
          precio de cada uno no cambia.
        </p>
        <Field label="Cantidad a cobrar" error={error} required>
          <input aria-label="Cantidad a cobrar" className="input" type="number" min={1} max={999} value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        <Button size="sm" variant="ghost" onClick={() => send(null)} disabled={mutation.isPending}>
          Volver a la cantidad de Vantia
        </Button>
      </div>
    </Modal>
  )
}

function DiscountModal({ o, onClose }: { o: OrderApi; onClose: () => void }) {
  const { toast } = useApp()
  const current = o.pricing.discount
  const [amount, setAmount] = useState(current ? formatPrice(current.amount).slice(1) : '')
  const [reason, setReason] = useState(current?.reason ?? '')
  const [errors, setErrors] = useState<DiscountErrors>({})
  const mutation = useSetDiscount()
  const save = () => {
    const r = discountBody(amount, reason, o.pricing)
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok) return
    mutation.mutate(
      { id: o.id, body: r.body },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Descuento guardado en la orden ${o.number}` })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Descuento de la orden ${o.number}`}
      subtitle="Se resta del total. Los precios del catálogo no cambian."
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar descuento
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <Field label="Valor en pesos" error={errors.amount} required>
          <input
            aria-label="Valor en pesos"
            className="input"
            inputMode="numeric"
            placeholder="30.000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Motivo" error={errors.reason} required>
          <input aria-label="Motivo" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
