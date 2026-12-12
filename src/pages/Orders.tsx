import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Plus,
  RefreshCw,
  FileUp,
  PenLine,
  FileText,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  ChevronRight,
  FileQuestion,
  Sheet,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import type { AppState, AuthStatus, Order, OrderLine, OrderOrigin, PaymentStatus, VerificationStatus } from '../models/types'
import { go, useApp, useRoute } from '../store/store'
import { Alert, Badge, Button, DataTable, Field, Modal, PageHeader, SearchInput, Select, Tabs, cx } from '../components/ui'
import { DiscChip, PayBadge, VerifBadge, clientName, patientName } from '../components/domain'
import { activateOnKey } from '../components/focus'
import { orderProgress, orderStatus } from '../domain/rules'
import { AUTH_LABEL, ORIGIN_LABEL, PAY_LABEL, VERIF_LABEL, fdate, nowIso, uid } from '../domain/labels'
import { DEMO_DOCS } from '../services/integrations'

interface OF {
  q: string
  payment: string
  status: string
  procedure: string
  area: string
  origin: string
  from: string
  to: string
  quote: boolean
}
const EMPTY: OF = { q: '', payment: '', status: '', procedure: '', area: '', origin: '', from: '', to: '', quote: false }

export function OrdersPage() {
  const { s } = useApp()
  const { query } = useRoute()
  const [f, setF] = useState<OF>({ ...EMPTY, status: query.estado ?? '', quote: query.cotizacion === '1' })
  const [showFilters, setShowFilters] = useState(!!query.estado || query.cotizacion === '1')
  const [newOpen, setNewOpen] = useState(query.nueva === '1')
  useEffect(() => {
    setF((x) => ({ ...x, status: query.estado ?? '', quote: query.cotizacion === '1' }))
    if (query.nueva === '1') setNewOpen(true)
  }, [query.estado, query.cotizacion, query.nueva])
  const set = (p: Partial<OF>) => setF((x) => ({ ...x, ...p }))
  const review = s.reviewDocs.filter((d) => d.status === 'pendiente').length

  const rows = useMemo(() => {
    const t = f.q.trim().toLowerCase()
    return s.orders
      .filter((o) => {
        if (t) {
          const discs = s.records.filter((r) => r.orderId === o.id && !r.voided).map((r) => r.discId.toLowerCase())
          const hay = [o.id, patientName(s, o.patient), clientName(s, o.client), s.clients.find((c) => c.id === o.client)?.clinic ?? '', fdate(o.createdAt)]
            .join(' ')
            .toLowerCase()
          if (!hay.includes(t) && !discs.some((d) => d.includes(t))) return false
        }
        if (f.payment && o.payment !== f.payment) return false
        if (f.status && orderStatus(s, o) !== f.status) return false
        if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
        if (f.area && s.clients.find((c) => c.id === o.client)?.area !== f.area) return false
        if (f.origin && o.origin !== f.origin) return false
        if (f.from && o.createdAt.slice(0, 10) < f.from) return false
        if (f.to && o.createdAt.slice(0, 10) > f.to) return false
        if (f.quote && !o.lines.some((l) => l.authStatus === 'pendiente_cotizacion')) return false
        return true
      })
      .sort((a, b) => b.id.localeCompare(a.id))
  }, [s, f])
  const activeCount = Object.entries(f).filter(([k, v]) => k !== 'q' && v).length

  return (
    <div className="anim-in">
      <PageHeader
        title="Órdenes"
        subtitle="Consulta, filtra y verifica las órdenes de trabajo del laboratorio."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setNewOpen(true)}>
            Nueva orden
          </Button>
        }
      />
      <div className="mb-4">
        <Tabs
          value="lista"
          onChange={(v) => v === 'revision' && go('/ordenes/revision')}
          tabs={[
            { value: 'lista', label: 'Todas las órdenes', count: s.orders.length },
            { value: 'revision', label: 'Revisión documental', count: review, icon: FileQuestion },
          ]}
        />
      </div>
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="N.º de orden, paciente, doctor o disco (ZR-00125)…" className="flex-1" />
          <div className="flex gap-2">
            <Button icon={SlidersHorizontal} onClick={() => setShowFilters(!showFilters)} className={cx(activeCount > 0 && 'border-brand text-brand')}>
              Filtros{activeCount > 0 && <span className="rounded-full bg-brand px-1.5 text-[10px] text-white">{activeCount}</span>}
            </Button>
            {(activeCount > 0 || f.q) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setF(EMPTY)
                  go('/ordenes')
                }}
              >
                Limpiar
              </Button>
            )}
          </div>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-b border-line bg-canvas/40 p-3 sm:grid-cols-4 sm:p-4 lg:grid-cols-8 anim-in">
            <label>
              <span className="label">Estado de verificación</span>
              <Select
                value={f.status}
                onChange={(v) => set({ status: v })}
                placeholder="Todos"
                options={Object.entries(VERIF_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Estado de pago</span>
              <Select
                value={f.payment}
                onChange={(v) => set({ payment: v })}
                placeholder="Todos"
                options={Object.entries(PAY_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Procedimiento</span>
              <Select
                value={f.procedure}
                onChange={(v) => set({ procedure: v })}
                placeholder="Todos"
                options={s.catalogs.procedures.map((p) => ({ value: p.id, label: p.name }))}
              />
            </label>
            <label>
              <span className="label">Área</span>
              <Select
                value={f.area}
                onChange={(v) => set({ area: v })}
                placeholder="Todas"
                options={s.catalogs.areas.map((p) => ({ value: p.id, label: p.name }))}
              />
            </label>
            <label>
              <span className="label">Origen</span>
              <Select
                value={f.origin}
                onChange={(v) => set({ origin: v })}
                placeholder="Todos"
                options={Object.entries(ORIGIN_LABEL).map(([value, label]) => ({ value, label }))}
              />
            </label>
            <label>
              <span className="label">Desde</span>
              <input type="date" className="input" value={f.from} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label>
              <span className="label">Hasta</span>
              <input type="date" className="input" value={f.to} onChange={(e) => set({ to: e.target.value })} />
            </label>
            <label className="flex items-end">
              <span className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium">
                <input type="checkbox" checked={f.quote} onChange={(e) => set({ quote: e.target.checked })} className="accent-[rgb(var(--brand))]" />
                Con cotización pendiente
              </span>
            </label>
          </div>
        )}
        <div className="px-4 py-2 text-xs text-ink-3">
          {rows.length} de {s.orders.length} órdenes
        </div>
        <DataTable
          rows={rows}
          rowKey={(o) => o.id}
          onRow={(o) => go('/ordenes/' + o.id)}
          columns={[
            { key: 'id', label: 'Orden', render: (o) => <span className="font-bold text-brand">{o.id}</span> },
            { key: 'f', label: 'Creación', render: (o) => <span className="text-ink-2">{fdate(o.createdAt)}</span> },
            { key: 'p', label: 'Paciente', render: (o) => <span className="font-medium">{patientName(s, o.patient)}</span> },
            { key: 'c', label: 'Cliente / doctor', render: (o) => <span className="text-ink-2">{clientName(s, o.client)}</span> },
            { key: 'n', label: 'Proc.', align: 'right', render: (o) => o.lines.length },
            { key: 'sol', label: 'Solic.', align: 'right', render: (o) => orderProgress(s, o).requested },
            { key: 'aut', label: 'Autoriz.', align: 'right', render: (o) => orderProgress(s, o).authorized },
            {
              key: 'fre',
              label: 'Fresadas',
              align: 'right',
              render: (o) => {
                const p = orderProgress(s, o)
                return (
                  <span className={cx('font-semibold', p.valid === p.authorized && p.authorized > 0 ? 'text-ok' : p.valid > p.authorized ? 'text-bad' : '')}>
                    {p.valid}
                  </span>
                )
              },
            },
            { key: 'pay', label: 'Pago', render: (o) => <PayBadge s={o.payment} /> },
            { key: 'ver', label: 'Verificación', render: (o) => <VerifBadge s={orderStatus(s, o)} /> },
            {
              key: 'cot',
              label: 'Cotiz.',
              align: 'right',
              render: (o) => {
                const n = o.lines.filter((l) => l.authStatus === 'pendiente_cotizacion').length
                return n ? <Badge tone="warn">{n}</Badge> : <span className="text-ink-3">—</span>
              },
            },
            { key: 'or', label: 'Origen', render: (o) => <span className="text-xs text-ink-2">{ORIGIN_LABEL[o.origin]}</span> },
            { key: 'a', label: '', render: (o) => <OrderActions o={o} s={s} /> },
          ]}
          mobileCard={(o) => <OrderCard o={o} s={s} />}
        />
      </div>
      <NewOrderModal
        open={newOpen}
        onClose={() => {
          setNewOpen(false)
          if (query.nueva) go('/ordenes')
        }}
      />
    </div>
  )
}

function OrderActions({ o, s }: { o: Order; s: AppState }) {
  const st = orderStatus(s, o)
  const canVerify = st === 'pendiente' || st === 'parcial' || st === 'discrepancias'
  return (
    <div className="flex justify-end gap-1">
      {canVerify && (
        <Button
          size="sm"
          variant="accent"
          onClick={(e) => {
            e.stopPropagation()
            go(`/ordenes/${o.id}/verificar`)
          }}
        >
          Verificar
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={(e) => {
          e.stopPropagation()
          go('/ordenes/' + o.id)
        }}
      >
        Abrir
      </Button>
    </div>
  )
}

function OrderCard({ o, s }: { o: Order; s: AppState }) {
  const p = orderProgress(s, o)
  const st = orderStatus(s, o)
  const discs = [...new Set(s.records.filter((r) => r.orderId === o.id && !r.voided).map((r) => r.discId))]
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-bold text-brand">{o.id}</span>
        <VerifBadge s={st} />
      </div>
      <p className="mt-1 text-sm font-semibold">{patientName(s, o.patient)}</p>
      <p className="text-xs text-ink-3">
        {clientName(s, o.client)} · {fdate(o.createdAt)}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <PayBadge s={o.payment} />
        <Badge tone="brand">
          {p.valid}/{p.authorized} fresadas
        </Badge>
        {p.quoting > 0 && <Badge tone="warn">{p.quoting} en cotización</Badge>}
        {discs.slice(0, 2).map((d) => (
          <DiscChip key={d} s={s} id={d} />
        ))}
      </div>
      {(st === 'pendiente' || st === 'parcial' || st === 'discrepancias') && (
        <Button
          size="md"
          variant="accent"
          className="mt-3 w-full"
          onClick={(e) => {
            e.stopPropagation()
            go(`/ordenes/${o.id}/verificar`)
          }}
        >
          Verificar fresados
        </Button>
      )}
    </div>
  )
}

// ================= Nueva orden =================
export function NewOrderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act, syncing, connection } = useApp()
  const [mode, setMode] = useState<'pick' | 'upload' | 'manual'>('pick')
  useEffect(() => {
    if (open) setMode('pick')
  }, [open])
  const offline = connection === 'offline'
  if (mode === 'manual') return <ManualOrderModal open={open} onClose={onClose} onBack={() => setMode('pick')} />
  if (mode === 'upload') return <UploadModal open={open} onClose={onClose} onBack={() => setMode('pick')} />
  const opts = [
    {
      id: 'sync',
      icon: Sheet,
      title: 'Sincronizar desde VANTIA',
      body: 'Consulta Google Sheets y el correo de órdenes. Crea las órdenes pagadas o parcialmente pagadas y actualiza las existentes.',
      disabled: offline,
    },
    {
      id: 'upload',
      icon: FileUp,
      title: 'Cargar PDF o fotografía',
      body: 'Extrae automáticamente los datos del documento. Si algo no se puede leer, irá a revisión documental.',
      disabled: offline,
    },
    { id: 'manual', icon: PenLine, title: 'Registro manual', body: 'Completa un formulario con los datos de la orden y sus procedimientos.', disabled: false },
  ]
  return (
    <Modal open={open} onClose={onClose} title="Nueva orden" subtitle="Selecciona cómo quieres registrar la orden" size="md">
      {offline && (
        <div className="mb-3">
          <Alert tone="warn" title="Sin conexión">
            La sincronización y el procesamiento de documentos requieren conexión. Puedes usar el registro manual.
          </Alert>
        </div>
      )}
      <div className="space-y-2.5">
        {opts.map((o) => (
          <button
            key={o.id}
            disabled={o.disabled || (o.id === 'sync' && syncing)}
            onClick={async () => {
              if (o.id === 'sync') {
                onClose()
                await act.runSync(true)
                go('/integraciones')
              } else setMode(o.id as 'upload' | 'manual')
            }}
            className="flex w-full items-start gap-4 rounded-2xl border border-line p-4 text-left transition hover:border-brand hover:bg-brand-50/40 disabled:opacity-50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
              {o.id === 'sync' && syncing ? <Loader2 className="h-5 w-5 animate-spin" /> : <o.icon className="h-5 w-5" />}
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{o.title}</span>
              <span className="mt-0.5 block text-xs text-ink-2">{o.body}</span>
            </span>
            <ChevronRight className="mt-3 h-4 w-4 text-ink-3" />
          </button>
        ))}
      </div>
    </Modal>
  )
}

function UploadModal({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack: () => void }) {
  const { act } = useApp()
  const [state, setState] = useState<'idle' | 'processing' | 'done' | 'error'>('idle')
  const [file, setFile] = useState<{ name: string; kind: 'pdf' | 'foto' } | null>(null)
  const [result, setResult] = useState<{ orderId?: string; reviewId?: string; detail?: string }>({})
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const run = async (name: string, kind: 'pdf' | 'foto') => {
    setFile({ name, kind })
    setState('processing')
    setErr('')
    try {
      const r = await act.processDocument(name, kind)
      setResult(r.order ? { orderId: r.order.id } : { reviewId: r.review!.id, detail: r.review!.issueDetail })
      setState('done')
    } catch (e) {
      setErr((e as Error).message)
      setState('error')
    }
  }
  const onFile = (f?: File) => {
    if (!f) return
    if (!/pdf|image/.test(f.type) && !/\.(pdf|jpe?g|png|heic)$/i.test(f.name)) {
      setErr('Formato no admitido. Usa PDF, JPG o PNG.')
      setState('error')
      return
    }
    void run(f.name, f.type.includes('pdf') || f.name.endsWith('.pdf') ? 'pdf' : 'foto')
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cargar PDF o fotografía"
      subtitle="El número de orden es el identificador principal de asociación"
      size="md"
      footer={
        state === 'done' ? (
          <>
            <Button
              onClick={() => {
                setState('idle')
                setFile(null)
              }}
            >
              Cargar otro
            </Button>
            {result.orderId ? (
              <Button
                variant="primary"
                onClick={() => {
                  onClose()
                  go('/ordenes/' + result.orderId)
                }}
              >
                Abrir orden {result.orderId}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  onClose()
                  go('/ordenes/revision/' + result.reviewId)
                }}
              >
                Revisar documento
              </Button>
            )}
          </>
        ) : (
          <Button variant="ghost" onClick={onBack}>
            Volver
          </Button>
        )
      }
    >
      {state === 'processing' && (
        <div className="py-10 text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
          <p className="mt-4 font-semibold">Procesando {file?.name}</p>
          <p className="mt-1 text-sm text-ink-2">Leyendo el documento y extrayendo la información…</p>
        </div>
      )}
      {state === 'done' &&
        (result.orderId ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-ok" />
            <p className="mt-3 text-lg font-semibold">Orden {result.orderId} creada automáticamente</p>
            <p className="mt-1 text-sm text-ink-2">
              El documento era legible y la orden se identificó correctamente, por lo que no requiere revisión manual. El PDF original quedó guardado en la
              orden.
            </p>
          </div>
        ) : (
          <div className="py-6 text-center">
            <AlertTriangle className="mx-auto h-11 w-11 text-warn" />
            <p className="mt-3 text-lg font-semibold">Enviado a revisión documental</p>
            <p className="mt-1 text-sm text-ink-2">{result.detail} No se inventó ningún dato faltante.</p>
          </div>
        ))}
      {(state === 'idle' || state === 'error') && (
        <>
          {state === 'error' && (
            <div className="mb-3">
              <Alert tone="bad" title="No se pudo procesar">
                {err}
              </Alert>
            </div>
          )}
          <div
            role="button"
            tabIndex={0}
            aria-label="Seleccionar un documento"
            onKeyDown={activateOnKey(() => input.current?.click())}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              onFile(e.dataTransfer.files[0])
            }}
            onClick={() => input.current?.click()}
            className={cx(
              'flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition',
              drag ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/50',
            )}
          >
            <UploadCloud className="h-9 w-9 text-brand" />
            <p className="mt-2 font-semibold">Arrastra un archivo o toca para seleccionarlo</p>
            <p className="text-xs text-ink-3">PDF, JPG o PNG · también puedes tomar una foto desde el celular</p>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
          <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-3">Documentos de demostración</p>
          <div className="space-y-2">
            {DEMO_DOCS.map((d) => (
              <button
                key={d.fileName}
                onClick={() => run(d.fileName, d.kind)}
                className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand hover:bg-brand-50/40"
              >
                {d.kind === 'pdf' ? <FileText className="h-5 w-5 text-brand" /> : <ImageIcon className="h-5 w-5 text-brand" />}
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{d.label}</span>
                  <span className="block text-xs text-ink-3">{d.description}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Modal>
  )
}

// ================= Formulario manual =================
type DraftLine = { id: string; procedure: string; requested: string; authorized: string; authStatus: AuthStatus; material: string; teeth: string }
export const newDraftLine = (): DraftLine => ({
  id: uid('DL'),
  procedure: '',
  requested: '1',
  authorized: '1',
  authStatus: 'autorizado',
  material: '',
  teeth: '',
})

export function OrderForm({
  s,
  initial,
  onSubmit,
  submitLabel,
  lockedId,
  onCancel,
}: {
  s: AppState
  initial?: Partial<{ id: string; date: string; patientName: string; client: string; payment: PaymentStatus; notes: string; lines: DraftLine[] }>
  onSubmit: (o: Order) => void
  submitLabel: string
  lockedId?: boolean
  onCancel?: () => void
}) {
  const [id, setId] = useState(initial?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? nowIso().slice(0, 10))
  const [patient, setPatient] = useState(initial?.patientName ?? '')
  const [client, setClient] = useState(initial?.client ?? '')
  const [payment, setPayment] = useState<PaymentStatus>(initial?.payment ?? 'pagada')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines?.length ? initial.lines : [newDraftLine()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const setLine = (i: number, p: Partial<DraftLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)))

  const submit = () => {
    const e: Record<string, string> = {}
    if (!/^\d{5}$/.test(id)) e.id = 'El número de orden debe tener 5 dígitos (ej. 00042).'
    else if (!lockedId && s.orders.some((o) => o.id === id)) e.id = `La orden ${id} ya existe. Los números de orden son únicos.`
    if (!patient.trim()) e.patient = 'Indica el paciente.'
    if (!client) e.client = 'Selecciona el cliente o doctor.'
    lines.forEach((l, i) => {
      if (!l.procedure) e['p' + i] = 'Selecciona el procedimiento.'
      const r = +l.requested,
        a = +l.authorized
      if (!(r > 0) || !Number.isInteger(r)) e['r' + i] = 'Cantidad inválida.'
      if (l.authStatus === 'autorizado' && (!(a > 0) || a > r || !Number.isInteger(a))) e['a' + i] = 'Entre 1 y la cantidad solicitada.'
    })
    setErrors(e)
    if (Object.keys(e).length) return
    let pid = s.patients.find((p) => p.name.toLowerCase() === patient.trim().toLowerCase())?.id
    const order: Order = {
      id,
      createdAt: date + 'T' + nowIso().slice(11),
      patient: pid ?? '__new__:' + patient.trim(),
      client,
      origin: 'manual',
      payment,
      notes: notes || undefined,
      documents: [],
      lines: lines.map((l, i): OrderLine => ({
        id: `L${id}-${i + 1}`,
        procedure: l.procedure,
        requested: +l.requested,
        authorized: l.authStatus === 'autorizado' ? +l.authorized : 0,
        authStatus: l.authStatus,
        material: l.material || s.catalogs.procedures.find((p) => p.id === l.procedure)?.defaultMaterial,
        teeth: l.teeth || undefined,
      })),
    }
    onSubmit(order)
  }
  const procs = s.catalogs.procedures.filter((p) => p.active)
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Número de orden" error={errors.id} required>
          <input
            disabled={lockedId}
            value={id}
            onChange={(e) => setId(e.target.value.replace(/\D/g, '').slice(0, 5))}
            inputMode="numeric"
            className="input"
            placeholder="00042"
          />
        </Field>
        <Field label="Fecha de la orden" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <Field label="Paciente" error={errors.patient} hint="Escribe el nombre; si ya existe se reutiliza." required>
          <input list="patients-list" value={patient} onChange={(e) => setPatient(e.target.value)} className="input" placeholder="Nombre del paciente" />
          <datalist id="patients-list">
            {s.patients.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </Field>
        <Field label="Cliente o doctor" error={errors.client} required>
          <Select
            value={client}
            onChange={setClient}
            placeholder="Seleccionar…"
            options={s.clients.map((c) => ({ value: c.id, label: `${c.name} · ${c.clinic}` }))}
          />
        </Field>
        <Field label="Estado de pago" hint="Independiente del estado de verificación.">
          <Select
            value={payment}
            onChange={(v) => setPayment(v as PaymentStatus)}
            options={Object.entries(PAY_LABEL).map(([value, label]) => ({ value, label }))}
          />
        </Field>
        <Field label="Observaciones">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Opcional" />
        </Field>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Procedimientos</p>
          <Button size="sm" icon={Plus} onClick={() => setLines([...lines, newDraftLine()])}>
            Agregar
          </Button>
        </div>
        <div className="space-y-2">
          {lines.map((l, i) => {
            const proc = s.catalogs.procedures.find((p) => p.id === l.procedure)
            return (
              <div key={l.id} className="rounded-xl border border-line p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <Field label="Procedimiento" error={errors['p' + i]} className="col-span-2">
                    <Select
                      value={l.procedure}
                      onChange={(v) => setLine(i, { procedure: v, material: '' })}
                      placeholder="Seleccionar…"
                      options={procs.map((p) => ({ value: p.id, label: p.name + (p.requiresMilling ? '' : ' (sin fresado)') }))}
                    />
                  </Field>
                  <Field label="Solicitadas" error={errors['r' + i]}>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={l.requested}
                      onChange={(e) => setLine(i, { requested: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Autorización">
                    <Select
                      value={l.authStatus}
                      onChange={(v) => setLine(i, { authStatus: v as AuthStatus })}
                      options={Object.entries(AUTH_LABEL).map(([value, label]) => ({ value, label }))}
                    />
                  </Field>
                  <Field label="Autorizadas" error={errors['a' + i]}>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      disabled={l.authStatus !== 'autorizado'}
                      value={l.authStatus === 'autorizado' ? l.authorized : '0'}
                      onChange={(e) => setLine(i, { authorized: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Material">
                    <Select
                      value={l.material}
                      onChange={(v) => setLine(i, { material: v })}
                      placeholder={proc?.defaultMaterial ? 'Por defecto' : 'No indicado'}
                      options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
                    />
                  </Field>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    value={l.teeth}
                    onChange={(e) => setLine(i, { teeth: e.target.value })}
                    className="input h-9 flex-1"
                    placeholder="Piezas dentales (opcional), ej. 14, 15"
                  />
                  {lines.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => setLines(lines.filter((_, j) => j !== i))}
                      aria-label="Quitar procedimiento"
                    />
                  )}
                </div>
                {proc && !proc.requiresMilling && (
                  <p className="mt-2 text-xs text-ink-3">Este procedimiento no requiere fresado: no generará asignación de discos ni discrepancias.</p>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        {onCancel && <Button onClick={onCancel}>Cancelar</Button>}
        <Button variant="primary" onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}

/** Resuelve pacientes nuevos creados desde formularios. */
export function materializePatient(s: AppState, o: Order): { order: Order; newPatient?: { id: string; name: string } } {
  if (!o.patient.startsWith('__new__:')) return { order: o }
  const name = o.patient.slice(8)
  const id = 'p' + (s.patients.length + 1) + uid('').slice(-3)
  return { order: { ...o, patient: id }, newPatient: { id, name } }
}

function ManualOrderModal({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack: () => void }) {
  const { s, act, toast } = useApp()
  return (
    <Modal open={open} onClose={onClose} title="Registro manual de orden" subtitle="Los campos marcados con * son obligatorios" size="lg">
      <OrderForm
        s={s}
        submitLabel="Crear orden"
        onCancel={onBack}
        onSubmit={(o) => {
          const { order, newPatient } = materializePatient(s, o)
          if (newPatient) act.addPatient(newPatient)
          act.createOrder(order, 'Registro manual mediante formulario')
          toast({ tone: 'ok', title: `Orden ${order.id} creada` })
          onClose()
          go('/ordenes/' + order.id)
        }}
      />
    </Modal>
  )
}
