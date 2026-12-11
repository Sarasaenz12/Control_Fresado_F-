// ===== Formularios compartidos: correcciones, reprocesos, discrepancias, línea de tiempo =====
import React, { useEffect, useMemo, useState } from 'react'
import {
  ClipboardPlus,
  RefreshCw,
  CreditCard,
  ShieldCheck,
  ScanLine,
  AlertTriangle,
  RotateCcw,
  PencilLine,
  Trash2,
  Disc3,
  Upload,
  FileText,
  Settings2,
  GitCompareArrows,
  Boxes,
} from 'lucide-react'
import type { AppState, AuditEvent, AuditType, DiscrepancyType, MillingRecord, OrderLine, Reprocess } from '../models/types'
import { useApp } from '../store/store'
import { Alert, Badge, Button, Field, Modal, Select, cx } from './ui'
import { DiscChip, procName } from './domain'
import { AUTH_LABEL, DISC_TYPE_LABEL, fdatetime, today } from '../domain/labels'
import { DiscPicker } from './DiscPicker'
import { discLabelById, millingCheck } from '../domain/inventory'
import { validQty } from '../domain/rules'

export function CorrectRecordModal({ record, onClose }: { record: MillingRecord | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [qty, setQty] = useState('')
  const [disc, setDisc] = useState('')
  const [milledAt, setMilledAt] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  useEffect(() => {
    if (record) {
      setQty(String(record.qty))
      setDisc(record.discId)
      setMilledAt(record.milledAt ?? '')
      setReason('')
      setErr({})
    }
  }, [record])
  if (!record) return null
  const save = () => {
    const e: Record<string, string> = {}
    const q = +qty
    if (!Number.isInteger(q) || q < 1) e.qty = 'Ingresa una cantidad entera mayor que 0. Para eliminar el registro usa «Anular».'
    if (!s.discs.some((d) => d.id === disc)) e.disc = 'El disco no existe.'
    else if (disc !== record.discId || (milledAt || undefined) !== record.milledAt) {
      const chk = millingCheck(s, disc, milledAt || undefined)
      if (chk.error) e.disc = chk.error
    }
    if (reason.trim().length < 5) e.reason = 'El motivo es obligatorio (mínimo 5 caracteres).'
    if (q === record.qty && disc === record.discId && (milledAt || undefined) === record.milledAt) e.reason = 'No hay cambios para guardar.'
    setErr(e)
    if (Object.keys(e).length) return
    act.correctRecord(record.id, { qty: q, discId: disc, milledAt: milledAt || undefined }, reason.trim())
    toast({ tone: 'ok', title: 'Registro corregido', body: 'Se conservaron los valores anteriores en el historial y se actualizaron los indicadores.' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Corregir registro de fresado"
      subtitle={`${record.orderId ? 'Orden ' + record.orderId : 'Registro histórico'} · ${procName(s, record.procedure)} · registrado ${fdatetime(record.registeredAt)}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Guardar corrección
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Alert tone="info">Las correcciones conservan los valores anteriores. Se permite corregir registros de órdenes completas.</Alert>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cantidad fresada" error={err.qty}>
            <input type="number" min={1} inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Fecha real de fresado">
            <input type="date" className="input" value={milledAt} onChange={(e) => setMilledAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Disco" error={err.disc}>
          <DiscPicker value={disc} onChange={setDisc} />
        </Field>
        <Field label="Motivo de la corrección" error={err.reason} required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: Se digitó ZR-00125 pero el trabajo se fresó en ZR-00132."
          />
        </Field>
      </div>
    </Modal>
  )
}

/** Insignia «Fresado autorizado / No autorizado» de un reproceso. */
export function MillingAuthBadge({ r }: { r: Reprocess }) {
  if (r.millingAuthorized === undefined) return <Badge tone="mute">Autorización sin indicar</Badge>
  return r.millingAuthorized ? <Badge tone="ok">Fresado autorizado</Badge> : <Badge tone="bad">No autorizado</Badge>
}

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
  const lines = order?.lines.filter((l) => validQty(s, l) > 0) ?? []
  const line = order?.lines.find((l) => l.id === lineId)
  const recs = line ? s.records.filter((r) => r.lineId === line.id && !r.voided) : []
  useEffect(() => {
    if (!edit && recs.length === 1) setOrigRec(recs[0].id)
  }, [lineId]) // eslint-disable-line
  const save = () => {
    const e: Record<string, string> = {}
    if (!order) e.order = 'Selecciona una orden con fresados registrados.'
    if (!line) e.line = 'Selecciona el procedimiento original.'
    const q = +qty
    if (!Number.isInteger(q) || q < 1) e.qty = 'Cantidad entera mayor que 0.'
    else if (line && q > validQty(s, line)) e.qty = `No puede superar las ${validQty(s, line)} unidades fresadas del procedimiento original.`
    if (!s.discs.some((d) => d.id === disc)) e.disc = 'Selecciona el disco usado en el reproceso.'
    else if (!edit || disc !== edit.discId) {
      const chk = millingCheck(s, disc, date)
      if (chk.error) e.disc = chk.error
    }
    if (!reason) e.reason = 'Selecciona el motivo.'
    if (!auth) e.auth = 'Indica si se autorizó el fresado.'
    if (edit && why.trim().length < 5) e.why = 'Indica el motivo de la modificación.'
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
  const millingOrders = s.orders.filter((o) => s.records.some((r) => r.orderId === o.id && !r.voided))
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
              options={millingOrders.map((o) => ({ value: o.id, label: `${o.id} · ${s.patients.find((p) => p.id === o.patient)?.name}` }))}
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

export function ManualDiscrepancyModal({ open, onClose, orderId }: { open: boolean; onClose: () => void; orderId: string }) {
  const { s, act, toast } = useApp()
  const o = s.orders.find((x) => x.id === orderId)
  const [lineId, setLineId] = useState('')
  const [type, setType] = useState<DiscrepancyType>('informacion')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setLineId('')
      setNotes('')
      setErr('')
      setType('informacion')
    }
  }, [open])
  if (!o) return null
  const lines = o.lines.filter((l) => l.authStatus === 'autorizado' && s.catalogs.procedures.find((p) => p.id === l.procedure)?.requiresMilling)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar discrepancia"
      subtitle={`Orden ${o.id}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="danger"
            onClick={() => {
              const l = o.lines.find((x) => x.id === lineId)
              if (!l || notes.trim().length < 5) {
                setErr('Selecciona el procedimiento y describe la inconsistencia.')
                return
              }
              act.addManualDiscrepancy({ orderId: o.id, lineId: l.id, type, notes: notes.trim(), authorized: l.authorized, milled: validQty(s, l) })
              toast({ tone: 'warn', title: 'Discrepancia registrada', body: 'La orden queda pendiente de resolución.' })
              onClose()
            }}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Field label="Procedimiento">
          <Select
            value={lineId}
            onChange={setLineId}
            placeholder="Seleccionar…"
            options={lines.map((l) => ({ value: l.id, label: `${procName(s, l.procedure)} · ${l.authorized} autorizadas` }))}
          />
        </Field>
        <Field label="Tipo">
          <Select
            value={type}
            onChange={(v) => setType(v as DiscrepancyType)}
            options={[
              { value: 'informacion', label: DISC_TYPE_LABEL.informacion },
              { value: 'manual', label: DISC_TYPE_LABEL.manual },
            ]}
          />
        </Field>
        <Field label="Descripción" required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej.: El color del disco no coincide con el solicitado."
          />
        </Field>
        <p className="text-xs text-ink-3">Las discrepancias de cantidad se detectan automáticamente al verificar.</p>
      </div>
    </Modal>
  )
}

export function EditLineModal({ orderId, line, onClose }: { orderId: string; line: OrderLine | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<OrderLine | null>(line)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    setD(line)
    setReason('')
    setErr('')
  }, [line])
  if (!line || !d) return null
  return (
    <Modal
      open
      onClose={onClose}
      title="Editar procedimiento"
      subtitle={`Orden ${orderId} · ${procName(s, line.procedure)}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (d.requested < 1 || d.authorized < 0 || d.authorized > d.requested) {
                setErr('Las cantidades no son válidas: autorizadas debe estar entre 0 y las solicitadas.')
                return
              }
              if (d.authStatus === 'autorizado' && d.authorized < 1) {
                setErr('Un procedimiento autorizado debe tener al menos 1 unidad autorizada.')
                return
              }
              if (reason.trim().length < 5) {
                setErr('Indica el motivo de la modificación.')
                return
              }
              act.updateLine(orderId, { ...d, authorized: d.authStatus === 'autorizado' ? d.authorized : 0 }, reason.trim())
              toast({ tone: 'ok', title: 'Procedimiento actualizado' })
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Alert tone="warn">Los cambios de autorización normalmente llegan desde Google Sheets. Usa esta edición solo para correcciones justificadas.</Alert>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Solicitadas">
            <input type="number" min={1} className="input" value={d.requested} onChange={(e) => setD({ ...d, requested: +e.target.value })} />
          </Field>
          <Field label="Autorizadas">
            <input
              type="number"
              min={0}
              className="input"
              value={d.authorized}
              disabled={d.authStatus !== 'autorizado'}
              onChange={(e) => setD({ ...d, authorized: +e.target.value })}
            />
          </Field>
          <Field label="Autorización">
            <Select
              value={d.authStatus}
              onChange={(v) => setD({ ...d, authStatus: v as OrderLine['authStatus'] })}
              options={Object.entries(AUTH_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <Field label="Material">
            <Select
              value={d.material ?? ''}
              onChange={(v) => setD({ ...d, material: v || undefined })}
              placeholder="No indicado"
              options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
            />
          </Field>
        </div>
        <Field label="Observaciones">
          <input className="input" value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value || undefined })} />
        </Field>
        <Field label="Motivo de la modificación" required>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

const EV_ICON: Record<AuditType, [React.ElementType, string]> = {
  orden_creada: [ClipboardPlus, 'bg-brand-50 text-brand'],
  sincronizacion: [RefreshCw, 'bg-info-bg text-info'],
  pago: [CreditCard, 'bg-ok-bg text-ok'],
  autorizacion: [ShieldCheck, 'bg-ok-bg text-ok'],
  verificacion: [ScanLine, 'bg-accent-100 text-brand'],
  discrepancia: [AlertTriangle, 'bg-bad-bg text-bad'],
  reproceso: [RotateCcw, 'bg-warn-bg text-warn'],
  correccion: [PencilLine, 'bg-info-bg text-info'],
  eliminacion: [Trash2, 'bg-mute-bg text-mute'],
  disco: [Disc3, 'bg-brand-50 text-brand'],
  importacion: [Upload, 'bg-brand-50 text-brand'],
  documento: [FileText, 'bg-warn-bg text-warn'],
  catalogo: [Settings2, 'bg-mute-bg text-mute'],
  conflicto: [GitCompareArrows, 'bg-warn-bg text-warn'],
  inventario: [Boxes, 'bg-accent-100 text-brand'],
}
export const EV_LABEL: Record<AuditType, string> = {
  orden_creada: 'Creación de orden',
  sincronizacion: 'Sincronización',
  pago: 'Actualización de pago',
  autorizacion: 'Autorización',
  verificacion: 'Verificación de fresado',
  discrepancia: 'Discrepancia',
  reproceso: 'Reproceso',
  correccion: 'Corrección',
  eliminacion: 'Eliminación lógica',
  disco: 'Disco',
  importacion: 'Importación',
  documento: 'Documento',
  catalogo: 'Catálogo',
  conflicto: 'Conflicto',
  inventario: 'Inventario',
}

export function Timeline({ events, s, showOrder }: { events: AuditEvent[]; s: AppState; showOrder?: boolean }) {
  return (
    <ol className="relative space-y-1">
      {events.map((e, i) => {
        const [Icon, cls] = EV_ICON[e.type]
        return (
          <li key={e.id} className="relative flex gap-3 pb-3">
            {i < events.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-28px)] w-px bg-line" />}
            <span className={cx('relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', cls)}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className="text-sm font-semibold">{e.title}</p>
                <span className="text-[11px] text-ink-3">{fdatetime(e.at)}</span>
              </div>
              {e.detail && <p className="text-xs text-ink-2">{e.detail}</p>}
              {e.reason && (
                <p className="mt-1 text-xs">
                  <span className="font-semibold text-ink-2">Motivo:</span> <span className="text-ink-2">{e.reason}</span>
                </p>
              )}
              {(e.before || e.after) && (
                <div className="mt-1.5 grid gap-1 text-[11px] sm:grid-cols-2">
                  {e.before && (
                    <div className="rounded-lg bg-bad-bg/60 px-2 py-1 text-ink-2">
                      <b className="text-bad">Antes:</b> {e.before}
                    </div>
                  )}
                  {e.after && (
                    <div className="rounded-lg bg-ok-bg/70 px-2 py-1 text-ink-2">
                      <b className="text-ok">Después:</b> {e.after}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-1 flex flex-wrap gap-1.5">
                {showOrder && e.orderId && (
                  <a href={'#/ordenes/' + e.orderId} className="text-[11px] font-semibold text-accent-600 hover:underline">
                    Orden {e.orderId}
                  </a>
                )}
                {e.discId && s.discs.some((d) => d.id === e.discId) && (
                  <a href={'#/discos/' + e.discId} className="text-[11px] font-semibold text-accent-600 hover:underline">
                    {discLabelById(s, e.discId)}
                  </a>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
