import React, { useState } from 'react'
import {
  ArrowLeft,
  ScanLine,
  Info,
  ListChecks,
  ClipboardCheck,
  FileText,
  AlertTriangle,
  RotateCcw,
  History,
  PencilLine,
  Ban,
  Plus,
  ShieldCheck,
  CloudUpload,
  ZoomIn,
  ZoomOut,
  Download,
  SearchX,
  Layers,
} from 'lucide-react'
import type { MillingRecord, Order, OrderLine } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, Card, ConfirmDialog, Empty, Field, Modal, Progress, Stat, Tabs, cx } from '../components/ui'
import { AuthBadge, DiscChip, LineBadge, OrderPaper, PayBadge, VerifBadge, clientOf, nm, patientName, procName } from '../components/domain'
import { MillingAuthBadge, CorrectRecordModal, EditLineModal, ManualDiscrepancyModal, ReprocessModal, Timeline } from '../components/editors'
import { isMillable, lineRecords, lineStatus, orderProgress, orderStatus, physicalQty, validQty, diffLabel } from '../domain/rules'
import { DISC_TYPE_LABEL, ORIGIN_LABEL, fdate, fdatetime } from '../domain/labels'
import { discLabelById } from '../domain/inventory'

type Tab = 'general' | 'procedimientos' | 'verificacion' | 'documentos' | 'discrepancias' | 'reprocesos' | 'historial'

export function OrderDetail({ id, tab: initialTab }: { id: string; tab?: string }) {
  const { s } = useApp()
  const [tab, setTab] = useState<Tab>((initialTab as Tab) || 'procedimientos')
  React.useEffect(() => {
    setTab((initialTab as Tab) || 'procedimientos')
  }, [initialTab, id])
  const o = s.orders.find((x) => x.id === id)
  if (!o)
    return (
      <Empty
        icon={SearchX}
        title={`No existe la orden ${id}`}
        body="Verifica el número o sincroniza con Google Sheets."
        action={<Button onClick={() => go('/ordenes')}>Volver a órdenes</Button>}
      />
    )
  const st = orderStatus(s, o)
  const p = orderProgress(s, o)
  const client = clientOf(s, o.client)
  const discs = s.discrepancies.filter((d) => d.orderId === o.id)
  const reps = s.reprocesses.filter((r) => r.orderId === o.id)
  const canVerify = o.lines.some((l) => isMillable(s, l) && lineStatus(s, l) !== 'verificado')
  return (
    <div className="anim-in">
      <button
        onClick={() => (history.length > 1 ? history.back() : go('/ordenes'))}
        className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Órdenes
      </button>
      <div className="card mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">Orden {o.id}</h1>
              <VerifBadge s={st} />
              <PayBadge s={o.payment} />
              {o.pendingSync && (
                <Badge tone="warn">
                  <CloudUpload className="h-3 w-3" />
                  Pendiente de sincronizar
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-2">
              <b className="text-ink">{patientName(s, o.patient)}</b> · {client?.name} · {client?.clinic}
            </p>
            <p className="mt-0.5 text-xs text-ink-3">
              Creada el {fdate(o.createdAt)} · Origen: {ORIGIN_LABEL[o.origin]} · Área: {nm(s.catalogs.areas, client?.area)}
            </p>
          </div>
          <div className="flex gap-2">
            {canVerify && (
              <Button variant="primary" size="lg" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar`)} className="flex-1 lg:flex-none">
                Verificar fresados
              </Button>
            )}
          </div>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold text-ink-2">Progreso de verificación</span>
              <span className="text-ink-3">
                {p.verifiedLines} de {p.totalLines} procedimientos fresables · {p.pct}%
              </span>
            </div>
            <Progress value={p.pct} tone={st === 'discrepancias' ? 'bad' : st === 'completa' ? 'ok' : 'brand'} className="h-2" />
            {p.quoting > 0 && (
              <p className="mt-2 text-xs text-warn">{p.quoting} procedimiento(s) pendientes de cotización: la orden no puede completarse hasta resolverlos.</p>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 lg:w-[460px]">
            <Stat label="Solicitadas" value={p.requested} />
            <Stat label="Autorizadas" value={p.authorized} />
            <Stat label="Válidas" value={p.valid} tone={p.valid === p.authorized && p.authorized ? 'ok' : undefined} />
            <Stat label="Físicas" value={p.physical} />
          </div>
        </div>
      </div>
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'general', label: 'Información', icon: Info },
            { value: 'procedimientos', label: 'Procedimientos', icon: ListChecks, count: o.lines.length },
            { value: 'verificacion', label: 'Verificación', icon: ClipboardCheck, count: s.records.filter((r) => r.orderId === o.id && !r.voided).length },
            { value: 'documentos', label: 'Documentos', icon: FileText, count: o.documents.length },
            { value: 'discrepancias', label: 'Discrepancias', icon: AlertTriangle, count: discs.filter((d) => d.status === 'abierta').length },
            { value: 'reprocesos', label: 'Reprocesos', icon: RotateCcw, count: reps.length },
            { value: 'historial', label: 'Historial', icon: History },
          ]}
        />
      </div>
      {tab === 'general' && <GeneralTab o={o} />}
      {tab === 'procedimientos' && <LinesTab o={o} />}
      {tab === 'verificacion' && <RecordsTab o={o} />}
      {tab === 'documentos' && <DocsTab o={o} />}
      {tab === 'discrepancias' && <DiscTab o={o} />}
      {tab === 'reprocesos' && <RepTab o={o} />}
      {tab === 'historial' && (
        <Card>
          <Timeline
            s={s}
            events={s.audit
              .filter((e) => e.orderId === o.id)
              .slice()
              .reverse()}
          />
        </Card>
      )}
    </div>
  )
}

function GeneralTab({ o }: { o: Order }) {
  const { s, act, toast } = useApp()
  const [edit, setEdit] = useState(false)
  const [pay, setPay] = useState(o.payment)
  const [notes, setNotes] = useState(o.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const client = clientOf(s, o.client)
  const rows: [string, React.ReactNode][] = [
    ['Número de orden', <b>{o.id}</b>],
    ['Fecha de creación', fdatetime(o.createdAt)],
    ['Paciente', patientName(s, o.patient)],
    ['Cliente o doctor', client?.name],
    ['Clínica / laboratorio', client?.clinic],
    ['Área', nm(s.catalogs.areas, client?.area)],
    ['Origen', ORIGIN_LABEL[o.origin]],
    ['Estado de pago', <PayBadge s={o.payment} />],
    ['Estado de verificación', <VerifBadge s={orderStatus(s, o)} />],
    ['Observaciones', o.notes ?? '—'],
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card
        title="Información general"
        action={
          <Button
            size="sm"
            icon={PencilLine}
            onClick={() => {
              setPay(o.payment)
              setNotes(o.notes ?? '')
              setEdit(true)
            }}
          >
            Editar
          </Button>
        }
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-3">{k}</dt>
              <dd className="mt-0.5 text-sm">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Independencia de estados" icon={ShieldCheck}>
        <p className="text-sm text-ink-2">
          El <b>estado de pago</b> proviene de Google Sheets y es independiente del <b>estado de verificación</b>, que se calcula a partir de los fresados
          registrados. Una orden pagada no implica que haya sido fresada.
        </p>
      </Card>
      <Modal
        open={edit}
        onClose={() => setEdit(false)}
        title="Editar información general"
        size="sm"
        footer={
          <>
            <Button onClick={() => setEdit(false)}>Cancelar</Button>
            <Button variant="primary" onClick={() => setConfirm(true)}>
              Guardar
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {o.origin === 'sheets' && (
            <Alert tone="warn">
              El pago de esta orden se sincroniza desde Google Sheets; un cambio manual podría sobrescribirse en la próxima sincronización.
            </Alert>
          )}
          <Field label="Estado de pago">
            <select className="input" value={pay} onChange={(e) => setPay(e.target.value as Order['payment'])}>
              <option value="pendiente">Pendiente</option>
              <option value="parcial">Parcialmente pagada</option>
              <option value="pagada">Pagada</option>
            </select>
          </Field>
          <Field label="Observaciones">
            <textarea className="input h-auto py-2" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar modificación"
        requireReason
        body="Esta modificación quedará registrada en el historial con los valores anteriores."
        onConfirm={(reason) => {
          act.updateOrder(o.id, { payment: pay, notes: notes || undefined }, reason)
          setEdit(false)
          toast({ tone: 'ok', title: 'Orden actualizada' })
        }}
      />
    </div>
  )
}

function LinesTab({ o }: { o: Order }) {
  const { s, act, toast, syncing } = useApp()
  const [editLine, setEditLine] = useState<OrderLine | null>(null)
  const [rep, setRep] = useState<string | null>(null)
  const [quote, setQuote] = useState<OrderLine | null>(null)
  const [qty, setQty] = useState(1)
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      {o.lines.map((l) => {
        const st = lineStatus(s, l)
        const recs = lineRecords(s, l)
        const discs = Object.entries(recs.reduce<Record<string, number>>((a, r) => ({ ...a, [r.discId]: (a[r.discId] ?? 0) + r.qty }), {}))
        const v = validQty(s, l),
          ph = physicalQty(s, l)
        const millable = isMillable(s, l)
        return (
          <div key={l.id} className={cx('card p-4', st === 'discrepancia' && 'border-bad/30', st === 'verificado' && 'border-ok/30')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {procName(s, l.procedure)}
                  {l.teeth && <span className="font-normal text-ink-3"> · piezas {l.teeth}</span>}
                </p>
                <p className="text-xs text-ink-3">Material solicitado: {l.material ? nm(s.catalogs.materials, l.material) : 'no indicado'}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                <AuthBadge s={l.authStatus} />
                <LineBadge s={st} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              <Stat label="Solicitada" value={l.requested} />
              <Stat label="Autorizada" value={l.authStatus === 'autorizado' ? l.authorized : '—'} />
              <Stat label="Fresada (válida)" value={millable ? v : '—'} tone={st === 'verificado' ? 'ok' : st === 'discrepancia' ? 'bad' : undefined} />
              <Stat
                label="Diferencia"
                value={millable && recs.length ? diffLabel(l.authorized, v) : '—'}
                tone={millable && recs.length && v !== l.authorized ? 'bad' : undefined}
              />
            </div>
            {ph > v && (
              <p className="mt-2 text-xs text-warn">
                {ph} unidades físicas ({ph - v} por reproceso) · solo {v} cuentan como válidas.
              </p>
            )}
            {discs.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="mr-1 self-center text-xs text-ink-3">Discos:</span>
                {discs.map(([d, q]) => (
                  <DiscChip key={d} s={s} id={d} qty={q} onClick={() => go('/discos/' + d)} />
                ))}
              </div>
            )}
            {l.notes && <p className="mt-2 text-xs text-ink-2">Obs.: {l.notes}</p>}
            {st === 'no_requiere' && <p className="mt-2 text-xs text-ink-3">No requiere fresado: no genera asignación de discos ni discrepancias.</p>}
            {st === 'pendiente_cotizacion' && (
              <Alert tone="warn">
                Pendiente de cotización. No se puede verificar hasta que el sistema externo confirme la autorización. No genera discrepancias.
              </Alert>
            )}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              {millable && st !== 'verificado' && (
                <Button size="sm" variant="accent" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
                  Verificar
                </Button>
              )}
              {millable && st === 'verificado' && (
                <Button size="sm" icon={Plus} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
                  Verificación adicional
                </Button>
              )}
              {st === 'pendiente_cotizacion' && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={syncing}
                  onClick={() => {
                    setQuote(l)
                    setQty(l.requested)
                  }}
                >
                  Simular aceptación de cotización
                </Button>
              )}
              {v > 0 && (
                <Button size="sm" icon={RotateCcw} onClick={() => setRep(l.id)}>
                  Reproceso
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEditLine(l)}>
                Editar
              </Button>
            </div>
          </div>
        )
      })}
      <EditLineModal orderId={o.id} line={editLine} onClose={() => setEditLine(null)} />
      <ReprocessModal open={!!rep} onClose={() => setRep(null)} orderId={o.id} lineId={rep ?? undefined} />
      <Modal
        open={!!quote}
        onClose={() => setQuote(null)}
        title="Simular aceptación de cotización"
        subtitle="Demostración: el sistema externo (Google Sheets) confirma la autorización"
        size="sm"
        footer={
          <>
            <Button onClick={() => setQuote(null)}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={async () => {
                const l = quote!
                setQuote(null)
                act.simulateQuote(o.id, l.id, qty)
                await new Promise((r) => setTimeout(r, 50))
                await act.runSync(true)
              }}
            >
              Registrar en Sheets y sincronizar
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          Se agregará un cambio en la hoja de cálculo indicando que el doctor aceptó la cotización y luego se ejecutará la sincronización. El procedimiento
          quedará disponible para verificar.
        </p>
        <Field label="Unidades autorizadas por el cliente" className="mt-3">
          <input
            type="number"
            min={1}
            max={quote?.requested}
            className="input"
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(quote?.requested ?? 1, +e.target.value)))}
          />
        </Field>
      </Modal>
    </div>
  )
}

function RecordsTab({ o }: { o: Order }) {
  const { s, act, toast } = useApp()
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const [voiding, setVoiding] = useState<MillingRecord | null>(null)
  const recs = s.records.filter((r) => r.orderId === o.id).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
  if (!recs.length)
    return (
      <Card>
        <Empty
          icon={ClipboardCheck}
          title="Aún no hay fresados registrados"
          body="Registra la primera verificación de esta orden."
          action={
            o.lines.some((l) => isMillable(s, l)) ? (
              <Button variant="primary" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar`)}>
                Verificar fresados
              </Button>
            ) : undefined
          }
        />
      </Card>
    )
  const batches = recs.reduce<Record<string, MillingRecord[]>>((a, r) => ({ ...a, [r.batch ?? r.id]: [...(a[r.batch ?? r.id] ?? []), r] }), {})
  return (
    <div className="space-y-3">
      {Object.entries(batches).map(([b, rs]) => {
        const l = o.lines.find((x) => x.id === rs[0].lineId)
        return (
          <Card
            key={b}
            title={
              <>
                {l ? procName(s, l.procedure) : procName(s, rs[0].procedure)}{' '}
                <span className="text-sm font-normal text-ink-3">· {rs.filter((r) => !r.voided).reduce((a, r) => a + r.qty, 0)} u.</span>
              </>
            }
            subtitle={`Registrado ${fdatetime(rs[0].registeredAt)} · fecha de fresado: ${rs[0].milledAt ? fdate(rs[0].milledAt) : 'no registrada'}`}
          >
            <div className="divide-y divide-line/70 rounded-xl border border-line">
              {rs.map((r) => (
                <div key={r.id} className={cx('flex flex-wrap items-center gap-3 px-3 py-2.5', r.voided && 'opacity-50')}>
                  <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
                  <span className={cx('text-sm font-semibold', r.voided && 'line-through')}>{r.qty} u.</span>
                  {r.pendingSync && (
                    <Badge tone="warn">
                      <CloudUpload className="h-3 w-3" />
                      Sin sincronizar
                    </Badge>
                  )}
                  {r.voided && <Badge tone="mute">Anulado: {r.voided.reason}</Badge>}
                  {r.notes && <span className="text-xs text-ink-3">{r.notes}</span>}
                  {!r.voided && (
                    <div className="ml-auto flex gap-1">
                      <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(r)}>
                        Corregir
                      </Button>
                      <Button size="sm" variant="ghost" icon={Ban} onClick={() => setVoiding(r)}>
                        Anular
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )
      })}
      <CorrectRecordModal record={edit} onClose={() => setEdit(null)} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        danger
        requireReason
        confirmLabel="Anular registro"
        title="Anular registro de fresado"
        body={
          <>
            El registro de <b>{voiding?.qty} u.</b> en el disco <b>{discLabelById(s, voiding?.discId)}</b> se marcará como anulado (eliminación lógica). No se
            borra definitivamente y quedará en el historial.
          </>
        }
        onConfirm={(reason) => {
          act.voidRecord(voiding!.id, reason)
          toast({ tone: 'ok', title: 'Registro anulado', body: 'Los estados e indicadores se actualizaron.' })
        }}
      />
    </div>
  )
}

function DocsTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [sel, setSel] = useState(o.documents[0]?.id)
  const [zoom, setZoom] = useState(1)
  if (!o.documents.length)
    return (
      <Card>
        <Empty icon={FileText} title="Sin documentos originales" body="Esta orden se registró manualmente sin PDF asociado." />
      </Card>
    )
  const doc = o.documents.find((d) => d.id === sel) ?? o.documents[0]
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card title="Documentos" pad={false}>
        <div className="p-2">
          {o.documents.map((d) => (
            <button
              key={d.id}
              onClick={() => setSel(d.id)}
              className={cx('flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left', d.id === doc.id ? 'bg-brand-50' : 'hover:bg-canvas')}
            >
              <FileText className="mt-0.5 h-4 w-4 text-brand" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{d.name}</span>
                <span className="block text-[11px] text-ink-3">
                  {d.source} · {fdate(d.receivedAt)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Card>
      <Card
        title={doc.name}
        subtitle="Documento original conservado"
        action={
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" icon={ZoomOut} onClick={() => setZoom(Math.max(0.6, zoom - 0.2))} aria-label="Alejar" />
            <Button size="sm" variant="ghost" icon={ZoomIn} onClick={() => setZoom(Math.min(1.8, zoom + 0.2))} aria-label="Acercar" />
            <Button size="sm" icon={Download} onClick={() => window.print()}>
              Imprimir
            </Button>
          </div>
        }
      >
        <div className="overflow-auto rounded-xl bg-canvas p-4">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }} className="transition-transform">
            <OrderPaper s={s} order={o} fileName={doc.name} />
          </div>
        </div>
      </Card>
    </div>
  )
}

function DiscTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const list = s.discrepancies.filter((d) => d.orderId === o.id).sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
  return (
    <Card
      title="Discrepancias de la orden"
      action={
        <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
          Registrar manual
        </Button>
      }
    >
      {list.length ? (
        <div className="space-y-2">
          {list.map((d) => {
            const l = o.lines.find((x) => x.id === d.lineId)
            return (
              <a
                key={d.id}
                href={`#/discrepancias?id=${d.id}`}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 hover:border-brand"
              >
                <AlertTriangle className={cx('h-5 w-5', d.status === 'abierta' ? 'text-bad' : 'text-ok')} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {l ? procName(s, l.procedure) : ''} · {DISC_TYPE_LABEL[d.type]}
                  </span>
                  <span className="block text-xs text-ink-3">
                    Autorizadas {d.authorized} · fresadas {d.milled} · detectada {fdatetime(d.detectedAt)}
                  </span>
                  {d.notes && <span className="block text-xs text-ink-2">{d.notes}</span>}
                </span>
                <Badge tone={d.status === 'abierta' ? 'bad' : 'ok'} dot>
                  {d.status === 'abierta' ? 'Abierta' : 'Resuelta'}
                </Badge>
              </a>
            )
          })}
        </div>
      ) : (
        <Empty icon={AlertTriangle} title="Sin discrepancias" body="Las cantidades fresadas coinciden con las autorizadas." />
      )}
      <ManualDiscrepancyModal open={open} onClose={() => setOpen(false)} orderId={o.id} />
    </Card>
  )
}

function RepTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const list = s.reprocesses.filter((r) => r.orderId === o.id)
  const canAdd = o.lines.some((l) => validQty(s, l) > 0)
  return (
    <Card
      title="Reprocesos"
      icon={Layers}
      action={
        canAdd ? (
          <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
            Registrar reproceso
          </Button>
        ) : undefined
      }
    >
      {list.length ? (
        <div className="space-y-2">
          {list.map((r) => {
            const l = o.lines.find((x) => x.id === r.lineId)
            return (
              <div key={r.id} className={cx('flex flex-wrap items-center gap-3 rounded-xl border border-line p-3', r.voided && 'opacity-50')}>
                <RotateCcw className="h-5 w-5 text-warn" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {r.qty} × {l ? procName(s, l.procedure) : ''} · {nm(s.catalogs.reasons, r.reason)}
                  </span>
                  <span className="block text-xs text-ink-3">
                    {fdate(r.date)} · original {r.originalDiscId ? discLabelById(s, r.originalDiscId) : 'no indicado'} → reproceso {discLabelById(s, r.discId)}
                    {r.notes ? ' · ' + r.notes : ''}
                  </span>
                </span>
                {r.originalDiscId && <DiscChip s={s} id={r.originalDiscId} onClick={() => go('/discos/' + r.originalDiscId)} />}
                <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
                <MillingAuthBadge r={r} />
                <Badge tone={r.result === 'valido' ? 'ok' : r.result === 'no_valido' ? 'bad' : 'warn'}>
                  {r.result === 'valido' ? 'Válido' : r.result === 'no_valido' ? 'No válido' : 'Pendiente'}
                </Badge>
              </div>
            )
          })}
        </div>
      ) : (
        <Empty
          icon={RotateCcw}
          title="Sin reprocesos"
          body={canAdd ? 'Registra un reproceso si algún trabajo debió fresarse nuevamente.' : 'Podrás registrar reprocesos cuando haya fresados verificados.'}
        />
      )}
      <ReprocessModal open={open} onClose={() => setOpen(false)} orderId={o.id} />
    </Card>
  )
}
