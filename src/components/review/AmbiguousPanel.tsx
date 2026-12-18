import { useState } from 'react'
import { ShieldQuestion } from 'lucide-react'
import type { ReviewDoc } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Alert, Button, Card, ConfirmDialog, Field, Select } from '../ui'
import { patientName, procName } from '../domain'
import { isValidAuthorization } from '../../domain/reviewDocs'

/** Autorización ambigua: no se asume nada; se registra solo lo confirmado con el cliente, o se archiva pendiente. */
export function AmbiguousPanel({ doc }: { doc: ReviewDoc }) {
  const { s, act, toast } = useApp()
  const o = s.orders.find((x) => x.id === doc.extracted.orderId)!
  const pend = o.lines.filter((l) => l.authStatus === 'pendiente_cotizacion')
  const [lineId, setLineId] = useState(pend[0]?.id ?? '')
  const [qty, setQty] = useState('')
  const [confirm, setConfirm] = useState(false)
  const l = o.lines.find((x) => x.id === lineId)
  return (
    <Card title="Autorización ambigua" icon={ShieldQuestion} subtitle={`Orden ${o.id} · ${patientName(s, o.patient)}`}>
      <p className="rounded-xl bg-canvas p-3 text-sm italic text-ink-2">{doc.extracted.lines[0]?.raw}</p>
      <p className="mt-3 text-sm text-ink-2">
        No se asume ninguna autorización. Mientras no se confirme, los procedimientos siguen <b>pendientes de cotización</b> y no generan discrepancias.
      </p>
      {pend.length ? (
        <div className="mt-4 space-y-3 rounded-xl border border-line p-3">
          <p className="text-sm font-semibold">Registrar autorización confirmada con el cliente</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Procedimiento">
              <Select
                value={lineId}
                onChange={setLineId}
                options={pend.map((x) => ({ value: x.id, label: `${procName(s, x.procedure)} (${x.requested} sol.)` }))}
              />
            </Field>
            <Field label="Unidades autorizadas">
              <input
                type="number"
                min={1}
                max={l?.requested}
                className="input"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Confirmadas"
              />
            </Field>
          </div>
          <Button variant="primary" className="w-full" disabled={!isValidAuthorization(qty, l)} onClick={() => setConfirm(true)}>
            Confirmar autorización
          </Button>
        </div>
      ) : (
        <Alert tone="info">La orden ya no tiene procedimientos pendientes de cotización.</Alert>
      )}
      <div className="mt-3 flex gap-2">
        <Button
          className="flex-1"
          onClick={() => {
            act.resolveReview(doc.id, 'asociado', { orderId: o.id })
            toast({ tone: 'info', title: 'Se mantiene pendiente de cotización', body: 'El documento quedó asociado a la orden.' })
            go('/ordenes/' + o.id)
          }}
        >
          Mantener pendiente y archivar
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        requireReason
        reasonLabel="Fuente de la confirmación"
        title="Confirmar autorización"
        body={
          <>
            Se autorizarán <b>{qty}</b> u. de {l && procName(s, l.procedure)}. Indica cómo se confirmó (ej. llamada con el doctor).
          </>
        }
        onConfirm={(reason) => {
          act.updateLine(o.id, { ...l!, authStatus: 'autorizado', authorized: +qty }, reason)
          act.resolveReview(doc.id, 'asociado', { orderId: o.id })
          toast({ tone: 'ok', title: 'Autorización registrada', body: 'El procedimiento quedó disponible para verificar.' })
          go('/ordenes/' + o.id)
        }}
      />
    </Card>
  )
}
