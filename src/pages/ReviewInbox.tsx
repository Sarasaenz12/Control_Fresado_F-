// ===== Bandeja de revisión documental =====
import React, { useState } from 'react'
import {
  ArrowLeft,
  FileQuestion,
  FileText,
  Image as ImageIcon,
  Link2,
  Trash2,
  FilePlus2,
  CheckCircle2,
  SearchX,
  Sheet,
  ShieldQuestion,
  Gauge,
} from 'lucide-react'
import type { ReviewDoc } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, Card, ConfirmDialog, Empty, Field, Modal, PageHeader, Segmented, Select, Tabs, cx } from '../components/ui'
import { OrderPaper, PayBadge, clientName, nm, patientName, procName } from '../components/domain'
import { OrderForm, materializePatient, newDraftLine } from './Orders'
import { ISSUE_LABEL, fdatetime, uid } from '../domain/labels'

export function ReviewInbox() {
  const { s } = useApp()
  const [status, setStatus] = useState<'pendiente' | 'resueltos'>('pendiente')
  const list = s.reviewDocs
    .filter((d) => (status === 'pendiente' ? d.status === 'pendiente' : d.status !== 'pendiente'))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  return (
    <div className="anim-in">
      <PageHeader title="Órdenes" subtitle="Documentos que no pudieron procesarse automáticamente. Nunca se inventa información faltante." />
      <div className="mb-4">
        <Tabs
          value="revision"
          onChange={(v) => v === 'lista' && go('/ordenes')}
          tabs={[
            { value: 'lista', label: 'Todas las órdenes', count: s.orders.length },
            { value: 'revision', label: 'Revisión documental', count: s.reviewDocs.filter((d) => d.status === 'pendiente').length, icon: FileQuestion },
          ]}
        />
      </div>
      <div className="mb-3 flex items-center justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pendiente', label: 'Pendientes' },
            { value: 'resueltos', label: 'Resueltos' },
          ]}
        />
        <p className="hidden text-xs text-ink-3 sm:block">Las órdenes identificadas correctamente se crean solas, sin pasar por aquí.</p>
      </div>
      {list.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((d) => (
            <a key={d.id} href={'#/ordenes/revision/' + d.id} className="card flex flex-col gap-3 p-4 transition hover:border-brand hover:shadow-pop">
              <div className="flex items-start gap-3">
                <span
                  className={cx(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    d.status === 'pendiente' ? 'bg-warn-bg text-warn' : 'bg-ok-bg text-ok',
                  )}
                >
                  {d.kind === 'foto' ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{d.fileName}</p>
                  <p className="text-xs text-ink-3">
                    {d.source} · {fdatetime(d.receivedAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={d.status === 'pendiente' ? 'warn' : 'mute'}>{ISSUE_LABEL[d.issue]}</Badge>
                {d.extracted.orderId && <Badge tone="brand">Orden {d.extracted.orderId}</Badge>}
                {d.status !== 'pendiente' && (
                  <Badge tone="ok">{d.status === 'creado' ? 'Orden creada' : d.status === 'asociado' ? 'Asociado' : 'Descartado'}</Badge>
                )}
              </div>
              <p className="line-clamp-2 text-sm text-ink-2">{d.issueDetail}</p>
              <div className="mt-auto flex items-center gap-2 text-xs text-ink-3">
                <Gauge className="h-3.5 w-3.5" />
                Calidad de lectura {d.quality}%
                <div className="h-1 flex-1 rounded-full bg-canvas">
                  <div
                    className={cx('h-1 rounded-full', d.quality < 50 ? 'bg-bad' : d.quality < 80 ? 'bg-warn' : 'bg-ok')}
                    style={{ width: d.quality + '%' }}
                  />
                </div>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon={CheckCircle2}
            title={status === 'pendiente' ? 'Bandeja vacía' : 'Sin documentos resueltos'}
            body={status === 'pendiente' ? 'Todos los documentos se procesaron correctamente.' : undefined}
          />
        </div>
      )}
    </div>
  )
}

export function ReviewDetail({ id }: { id: string }) {
  const { s, act, toast } = useApp()
  const doc = s.reviewDocs.find((d) => d.id === id)
  const [assoc, setAssoc] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [pane, setPane] = useState<'doc' | 'datos'>('datos')
  if (!doc) return <Empty icon={SearchX} title="Documento no encontrado" action={<Button onClick={() => go('/ordenes/revision')}>Volver</Button>} />
  const ex = doc.extracted
  const patientMatch = ex.patient ? s.patients.find((p) => p.name === ex.patient) : undefined
  const existing = ex.orderId && /^\d{5}$/.test(ex.orderId) ? s.orders.find((o) => o.id === ex.orderId) : undefined
  const resolved = doc.status !== 'pendiente'
  const initial = {
    id: ex.orderId && /^\d{5}$/.test(ex.orderId) ? ex.orderId : '',
    date: ex.date,
    patientName: ex.patient ?? '',
    client: ex.client ?? '',
    payment: ex.payment ?? doc.sheetsData?.payment ?? 'pagada',
    notes: '',
    lines: ex.lines.length
      ? ex.lines.map((l) => ({
          ...newDraftLine(),
          procedure: l.procedure ?? '',
          requested: l.qty ? String(l.qty) : '',
          authorized: l.qty && l.authStatus === 'autorizado' ? String(l.qty) : '',
          authStatus: l.authStatus ?? 'pendiente_cotizacion',
          teeth: '',
        }))
      : undefined,
  }
  return (
    <div className="anim-in">
      <button onClick={() => go('/ordenes/revision')} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Revisión documental
      </button>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">{doc.fileName}</h1>
          <p className="text-sm text-ink-2">
            {doc.source} · recibido {fdatetime(doc.receivedAt)} · calidad de lectura {doc.quality}%
          </p>
        </div>
        {!resolved && (
          <div className="flex flex-wrap gap-2">
            <Button icon={Trash2} onClick={() => setDiscard(true)}>
              Descartar
            </Button>
            <Button icon={Link2} onClick={() => setAssoc(true)}>
              Asociar a orden existente
            </Button>
          </div>
        )}
      </div>
      <div className="mb-4">
        <Alert
          tone={resolved ? 'ok' : 'warn'}
          title={
            resolved
              ? `Resuelto: ${doc.status === 'creado' ? 'orden creada' : doc.status === 'asociado' ? 'asociado a orden' : 'descartado'}${doc.resultOrderId ? ' ' + doc.resultOrderId : ''}`
              : ISSUE_LABEL[doc.issue]
          }
        >
          {doc.issueDetail}
        </Alert>
      </div>
      <div className="mb-3 lg:hidden">
        <Segmented
          value={pane}
          onChange={setPane}
          options={[
            { value: 'doc', label: 'Documento original' },
            { value: 'datos', label: 'Datos extraídos' },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={cx(pane !== 'doc' && 'hidden lg:block')}>
          <Card title="Documento original" icon={FileText}>
            <div className="rounded-xl bg-canvas p-3">
              <OrderPaper
                s={s}
                fileName={doc.fileName}
                blur={doc.issue === 'baja_calidad' ? 1.6 : 0}
                illegible={doc.issue === 'ilegible'}
                patientLabel={ex.patient}
                order={{ id: ex.orderId, client: ex.client, createdAt: ex.date }}
                rawLines={ex.lines.map((l) => l.raw)}
              />
            </div>
          </Card>
        </div>
        <div className={cx('space-y-4', pane !== 'datos' && 'hidden lg:block')}>
          {doc.sheetsData && (
            <Card title="Comparación con Google Sheets" icon={Sheet}>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-canvas p-3">
                  <p className="text-[11px] font-semibold uppercase text-ink-3">Google Sheets</p>
                  <p className="mt-1 font-semibold">Orden {doc.sheetsData.orderId}</p>
                  <p className="text-ink-2">{doc.sheetsData.summary}</p>
                  <div className="mt-1">
                    <PayBadge s={doc.sheetsData.payment} />
                  </div>
                </div>
                <div className="rounded-xl bg-canvas p-3">
                  <p className="text-[11px] font-semibold uppercase text-ink-3">PDF</p>
                  <p className="mt-1 font-semibold">Orden {ex.orderId ?? '—'}</p>
                  <p className="text-ink-2">
                    {ex.lines.map((l) => (l.qty ?? '?') + ' × ' + (l.procedure ? procName(s, l.procedure) : l.raw)).join(' · ') || '—'}
                  </p>
                </div>
              </div>
              {existing && (
                <p className="mt-2 text-xs text-ink-2">
                  En el aplicativo:{' '}
                  {existing.lines
                    .map((l) => `${l.requested} × ${procName(s, l.procedure)} (${l.authStatus === 'autorizado' ? l.authorized + ' aut.' : 'en cotización'})`)
                    .join(' · ')}
                </p>
              )}
            </Card>
          )}
          {doc.issue === 'autorizacion_ambigua' && existing && !resolved ? (
            <AmbiguousPanel doc={doc} />
          ) : !resolved ? (
            <Card
              title="Información extraída y editable"
              subtitle="Completa o corrige solo con información verificable. Los campos vacíos no se pudieron leer."
            >
              {doc.issue === 'duplicada' && existing && (
                <div className="mb-3">
                  <Alert tone="warn" title={`La orden ${existing.id} ya existe`}>
                    {patientName(s, existing.patient)} · {clientName(s, existing.client)}. Lo habitual es asociar el documento a la orden existente o
                    descartarlo.
                  </Alert>
                </div>
              )}
              {ex.lines.some((l) => !l.procedure) && (
                <div className="mb-3">
                  <Alert tone="info" title="Procedimiento no reconocido">
                    «{ex.lines.find((l) => !l.procedure)?.raw}». Selecciona el procedimiento equivalente o agrégalo al catálogo en Configuración.
                  </Alert>
                </div>
              )}
              <OrderForm
                key={doc.id}
                s={s}
                initial={initial}
                submitLabel="Confirmar creación de orden"
                onSubmit={(o) => {
                  if (s.orders.some((x) => x.id === o.id)) {
                    toast({ tone: 'bad', title: 'La orden ya existe', body: 'Usa «Asociar a orden existente».' })
                    return
                  }
                  const { order, newPatient } = materializePatient(s, { ...o, origin: doc.kind === 'foto' ? 'pdf' : 'pdf' })
                  if (newPatient) act.addPatient(newPatient)
                  act.resolveReview(doc.id, 'creado', { order })
                  toast({ tone: 'ok', title: `Orden ${order.id} creada`, body: 'El documento original quedó asociado.' })
                  go('/ordenes/' + order.id)
                }}
              />
            </Card>
          ) : (
            <Card>
              <Empty
                icon={CheckCircle2}
                title="Documento resuelto"
                body={doc.resolvedAt ? 'Resuelto ' + fdatetime(doc.resolvedAt) : ''}
                action={
                  doc.resultOrderId ? (
                    <Button variant="primary" onClick={() => go('/ordenes/' + doc.resultOrderId)}>
                      Abrir orden {doc.resultOrderId}
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          )}
        </div>
      </div>
      <AssociateModal open={assoc} onClose={() => setAssoc(false)} doc={doc} suggested={existing?.id} />
      <ConfirmDialog
        open={discard}
        onClose={() => setDiscard(false)}
        danger
        requireReason
        title="Descartar documento"
        confirmLabel="Descartar"
        body="El documento se marcará como descartado. Se conserva en la bandeja de resueltos y en el historial."
        onConfirm={(reason) => {
          act.resolveReview(doc.id, 'descartado', { reason })
          toast({ tone: 'ok', title: 'Documento descartado' })
          go('/ordenes/revision')
        }}
      />
    </div>
  )
}

function AssociateModal({ open, onClose, doc, suggested }: { open: boolean; onClose: () => void; doc: ReviewDoc; suggested?: string }) {
  const { s, act, toast } = useApp()
  const [orderId, setOrderId] = useState(suggested ?? '')
  React.useEffect(() => {
    if (open) setOrderId(suggested ?? '')
  }, [open, suggested])
  const o = s.orders.find((x) => x.id === orderId)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asociar a orden existente"
      subtitle="El documento se conservará como documento original de la orden"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            disabled={!o}
            onClick={() => {
              act.resolveReview(doc.id, 'asociado', { orderId })
              toast({ tone: 'ok', title: `Documento asociado a la orden ${orderId}` })
              onClose()
              go('/ordenes/' + orderId + '?tab=documentos')
            }}
          >
            Asociar
          </Button>
        </>
      }
    >
      <Field label="Orden">
        <Select
          value={orderId}
          onChange={setOrderId}
          placeholder="Seleccionar orden…"
          options={[...s.orders]
            .sort((a, b) => b.id.localeCompare(a.id))
            .map((x) => ({ value: x.id, label: `${x.id} · ${patientName(s, x.patient)} · ${clientName(s, x.client)}` }))}
        />
      </Field>
      {o && (
        <div className="mt-3 rounded-xl bg-canvas p-3 text-sm">
          <p className="font-semibold">{patientName(s, o.patient)}</p>
          <p className="text-ink-2">{o.lines.map((l) => `${l.requested} × ${procName(s, l.procedure)}`).join(' · ')}</p>
          <p className="mt-1 text-xs text-ink-3">
            Los procedimientos de la orden no se modifican. Si el documento indica cantidades distintas, edítalas desde el detalle de la orden indicando el
            motivo.
          </p>
        </div>
      )}
    </Modal>
  )
}

function AmbiguousPanel({ doc }: { doc: ReviewDoc }) {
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
          <Button variant="primary" className="w-full" disabled={!l || !(+qty >= 1 && +qty <= (l?.requested ?? 0))} onClick={() => setConfirm(true)}>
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
