import { useEffect, useState } from 'react'
import type { Reprocess } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select, cx } from '../ui'
import { procName } from '../domain'
import { fdatetime, today } from '../../domain/labels'
import { DiscPicker } from '../disc-picker'
import { discLabelById } from '../../domain/inventory'
import { validQty } from '../../domain/rules'
import { millingOrders, reprocessLines, validateReprocess } from '../../domain/corrections'

/** Registrar o editar un reproceso: orden, procedimiento, fresado original, disco, autorización y resultado. */
export function ReprocessModal({
  open,
  onClose,
  orderId: initialOrder,
  lineId: initialLine,
  edit,
}: {
  open: boolean
  onClose: () => void
  orderId?: string
  lineId?: string
  edit?: Reprocess
}) {
  const { s, act, toast } = useApp()
  const [orderId, setOrderId] = useState('')
  const [lineId, setLineId] = useState('')
  const [origRec, setOrigRec] = useState('')
  const [disc, setDisc] = useState('')
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState('')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [result, setResult] = useState<Reprocess['result']>('valido')
  const [auth, setAuth] = useState<'' | 'si' | 'no'>('')
  const [why, setWhy] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!open) return
    setErr({})
    if (edit) {
      setOrderId(edit.orderId)
      setLineId(edit.lineId)
      setOrigRec(edit.originalRecordId ?? '')
      setDisc(edit.discId)
      setQty(String(edit.qty))
      setReason(edit.reason)
      setDate(edit.date.slice(0, 10))
      setNotes(edit.notes ?? '')
      setResult(edit.result)
      setAuth(edit.millingAuthorized === undefined ? '' : edit.millingAuthorized ? 'si' : 'no')
      setWhy('')
    } else {
      setOrderId(initialOrder ?? '')
      setLineId(initialLine ?? '')
      setOrigRec('')
      setDisc('')
      setQty('1')
      setReason('')
      setDate(today())
      setNotes('')
      setResult('valido')
      setAuth('')
    }
  }, [open, edit, initialOrder, initialLine])
  const order = s.orders.find((o) => o.id === orderId)
  const lines = reprocessLines(s, order)
  const line = order?.lines.find((l) => l.id === lineId)
  const recs = line ? s.records.filter((r) => r.lineId === line.id && !r.voided) : []
  useEffect(() => {
    if (!edit && recs.length === 1) setOrigRec(recs[0].id)
  }, [lineId]) // eslint-disable-line
  const save = () => {
    const e = validateReprocess(s, { order, line, qty, disc, date, reason, auth, why, edit })
    const q = +qty
    setErr(e)
    if (Object.keys(e).length) return
    const orig = s.records.find((r) => r.id === origRec)
    const payload = {
      orderId,
      lineId,
      originalRecordId: orig?.id,
      originalDiscId: orig?.discId,
      discId: disc,
      qty: q,
      reason,
      notes: notes || undefined,
      result,
      millingAuthorized: auth === 'si',
    }
    if (edit) act.updateReprocess(edit.id, { ...payload, date: date + 'T12:00:00' }, why.trim())
    else act.addReprocess({ ...payload, date })
    toast({ tone: 'ok', title: edit ? 'Reproceso actualizado' : 'Reproceso registrado', body: 'Suma unidades físicas, pero no unidades válidas de la orden.' })
    onClose()
  }
  const orders = millingOrders(s)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edit ? 'Editar reproceso' : 'Registrar reproceso'}
      subtitle="Trabajo que debió fresarse nuevamente"
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            {edit ? 'Guardar cambios' : 'Registrar reproceso'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Orden asociada" error={err.order} required>
            <Select
              value={orderId}
              disabled={!!edit || !!initialOrder}
              onChange={(v) => {
                setOrderId(v)
                setLineId('')
                setOrigRec('')
              }}
              placeholder="Seleccionar orden…"
              options={orders.map((o) => ({ value: o.id, label: `${o.id} · ${s.patients.find((p) => p.id === o.patient)?.name}` }))}
            />
          </Field>
          <Field label="Procedimiento original" error={err.line} required>
            <Select
              value={lineId}
              disabled={!order || !!edit}
              onChange={(v) => {
                setLineId(v)
                setOrigRec('')
              }}
              placeholder="Seleccionar…"
              options={lines.map((l) => ({ value: l.id, label: `${procName(s, l.procedure)} · ${validQty(s, l)} fresadas` }))}
            />
          </Field>
        </div>
        {line && (
          <Field label="Fresado original (disco inicial)" hint="Opcional: vincula el reproceso con el registro original.">
            <div className="flex flex-wrap gap-2">
              {recs.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setOrigRec(origRec === r.id ? '' : r.id)}
                  className={cx('rounded-xl border px-3 py-2 text-left text-xs', origRec === r.id ? 'border-brand bg-brand-50' : 'border-line')}
                >
                  <span className="font-semibold">{discLabelById(s, r.discId)}</span> · {r.qty} u.
                  <br />
                  <span className="text-ink-3">{fdatetime(r.registeredAt)}</span>
                </button>
              ))}
            </div>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Cantidad reprocesada" error={err.qty} required>
            <input type="number" min={1} inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Motivo" error={err.reason} required>
            <Select
              value={reason}
              onChange={setReason}
              placeholder="Seleccionar…"
              options={s.catalogs.reasons.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))}
            />
          </Field>
          <Field label="Fecha">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Disco utilizado para el reproceso" error={err.disc} required>
          <DiscPicker value={disc} onChange={setDisc} material={line?.material} />
        </Field>
        <Field label="¿Se autorizó el fresado de este reproceso?" error={err.auth} required>
          <div role="radiogroup" aria-label="¿Se autorizó el fresado de este reproceso?" className="grid grid-cols-2 gap-2 sm:w-72">
            {(
              [
                ['si', 'Sí, autorizado'],
                ['no', 'No autorizado'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={auth === v}
                onClick={() => {
                  setAuth(v)
                  setErr((x) => ({ ...x, auth: '' }))
                }}
                className={cx(
                  'flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition',
                  auth === v ? (v === 'si' ? 'border-ok bg-ok-bg text-ok' : 'border-bad bg-bad-bg text-bad') : 'border-line text-ink-2 hover:bg-canvas',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Resultado de la verificación">
            <Select
              value={result}
              onChange={(v) => setResult(v as Reprocess['result'])}
              options={[
                { value: 'valido', label: 'Válido' },
                { value: 'no_valido', label: 'No válido' },
                { value: 'pendiente', label: 'Pendiente de verificar' },
              ]}
            />
          </Field>
          <Field label="Observaciones">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </Field>
        </div>
        {edit && (
          <Field label="Motivo de la modificación" error={err.why} required>
            <input className="input" value={why} onChange={(e) => setWhy(e.target.value)} />
          </Field>
        )}
        <Alert tone="info">
          Las unidades reprocesadas se cuentan como <b>fresados físicos</b>; las unidades válidas de la orden no se duplican.
        </Alert>
      </div>
    </Modal>
  )
}
