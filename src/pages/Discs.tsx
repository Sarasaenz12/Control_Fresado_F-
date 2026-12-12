import React, { useMemo, useState } from 'react'
import {
  Boxes,
  SlidersHorizontal,
  X,
  ArrowLeft,
  Plus,
  Disc3,
  PencilLine,
  SearchX,
  LayoutGrid,
  List,
  ClipboardList,
  Users,
  Stethoscope,
  Layers,
  RotateCcw,
  Hash,
  Undo2,
  PackageMinus,
  History,
  FileText,
  Route,
  Info,
} from 'lucide-react'
import type { Disc, Filters, MillingRecord } from '../models/types'
import { go, useApp } from '../store/store'
import { Badge, Button, Card, ConfirmDialog, DataTable, Empty, Field, Modal, PageHeader, SearchInput, Segmented, Select, Stat, cx } from '../components/ui'
import { FilterBar } from '../components/FilterBar'
import { DiscIcon, DiscNumber, DiscSpecs, DiscStatusBadge, VerifBadge, clientName, nm, patientName, procName } from '../components/domain'
import { AssignNumberModal, CorrectMovementModal, DeliverModal, DiscLifecycle, MovementsTable, ReturnModal } from '../components/inventory'
import { DISC_STATUS_LABEL, ORIGIN_LABEL_DISC, PENDING_NUMBER, daysBetween, findDisc, movementsOf, referenceFull } from '../domain/inventory'
import type { DiscStatus, InventoryMovement } from '../models/types'
import { QuickDiscForm } from '../components/DiscPicker'
import { ChartCard, SimpleChart } from '../components/charts'
import { CorrectRecordModal } from '../components/editors'
import { orderStatus } from '../domain/rules'
import { fdate, fdatetime, today } from '../domain/labels'
import { aggregate } from '../domain/analytics'

function discStats(s: ReturnType<typeof useApp>['s'], id: string) {
  const recs = s.records.filter((r) => r.discId === id && !r.voided)
  const reps = s.reprocesses.filter((r) => r.discId === id && !r.voided)
  const units = recs.reduce((a, r) => a + r.qty, 0) + reps.reduce((a, r) => a + r.qty, 0)
  const jobs = recs.length + reps.length
  const last = [...recs.map((r) => r.milledAt ?? r.registeredAt), ...reps.map((r) => r.date)].sort((a, b) => a.localeCompare(b)).pop()
  return { recs, reps, units, jobs, last }
}

const STATUS_SHORT: Partial<Record<DiscStatus, string>> = { retirado: 'Retirados', eliminado: 'Eliminados' }

export function DiscsPage() {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filters>({})
  const [view, setView] = useState<'tabla' | 'tarjetas'>('tabla')
  const [create, setCreate] = useState(false)
  const [st, setSt] = useState<'todos' | DiscStatus>('todos')
  const [showFilters, setShowFilters] = useState(false)
  // Los discos aún disponibles se gestionan como cantidades por referencia en Inventario (sin número todavía)
  const numbered = s.discs.filter((d) => d.status !== 'disponible')
  const rows = useMemo(
    () =>
      numbered
        .filter((d) => {
          const t = q
            .trim()
            .toLowerCase()
            .replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
            .replace(/^#/, '')
          if (
            t &&
            ![
              (d.number ?? PENDING_NUMBER).replace(/^#/, ''),
              d.reference ? referenceFull(s, d.reference) : '',
              nm(s.catalogs.materials, d.material),
              nm(s.catalogs.brands, d.brand),
              nm(s.catalogs.colors, d.color),
              d.notes ?? '',
            ]
              .join(' ')
              .toLowerCase()
              .includes(t)
          )
            return false
          if (st !== 'todos' && d.status !== st) return false
          return (
            (!f.material || d.material === f.material) &&
            (!f.brand || d.brand === f.brand) &&
            (!f.color || d.color === f.color) &&
            (!f.thickness || d.thickness === f.thickness) &&
            (!f.area || d.area === f.area) &&
            (!f.dtype || d.type === f.dtype)
          )
        })
        .map((d) => ({ d, ...discStats(s, d.id) }))
        .sort((a, b) => (b.last ?? b.d.deliveredAt ?? b.d.receivedAt ?? '').localeCompare(a.last ?? a.d.deliveredAt ?? a.d.receivedAt ?? '')),
    [s, q, f, st],
  )
  const count = (x: DiscStatus) => numbered.filter((d) => d.status === x).length
  const c = s.catalogs
  const FDEF: [keyof Filters, string, { id: string; name: string }[]][] = [
    ['material', 'Material', c.materials],
    ['dtype', 'Tipo', c.discTypes],
    ['brand', 'Marca', c.brands],
    ['color', 'Color', c.colors],
    ['thickness', 'Altura', c.thicknesses],
    ['area', 'Área', c.areas],
  ]
  const stOpts: { value: 'todos' | DiscStatus; label: string }[] = [
    { value: 'todos', label: `Todos ${numbered.length}` },
    ...(['en_uso', 'retirado', ...(count('eliminado') ? ['eliminado'] : [])] as DiscStatus[]).map((x) => ({
      value: x,
      label: `${STATUS_SHORT[x] ?? DISC_STATUS_LABEL[x]} ${count(x)}`,
    })),
  ]
  const activeF = FDEF.filter(([k]) => f[k]).map(([k, label, list]) => [k, label, nm(list, f[k] as string)] as const)
  return (
    <div className="anim-in">
      <PageHeader
        title="Discos"
        subtitle="Identificación, ciclo de utilización y trazabilidad de cada disco físico."
        actions={
          <>
            <Button icon={Boxes} onClick={() => go('/inventario')}>
              Ver inventario
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setCreate(true)}>
              Registrar disco histórico
            </Button>
          </>
        }
      />
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:p-4 xl:flex-row xl:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por número (#252), referencia, material…" className="flex-1" />
          <div className="flex items-end gap-2 sm:items-center">
            <label className="min-w-0 flex-1 sm:hidden">
              <span className="label">Estado del disco</span>
              <Select value={st} onChange={(v) => setSt((v || 'todos') as 'todos' | DiscStatus)} options={stOpts} />
            </label>
            <div className="hidden sm:block">
              <Segmented value={st} onChange={setSt} size="sm" options={stOpts} />
            </div>
            <Button
              icon={SlidersHorizontal}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              className={cx('shrink-0', activeF.length > 0 && 'border-brand text-brand')}
            >
              Filtros{activeF.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{activeF.length}</span>}
            </Button>
            <button
              onClick={() => setView(view === 'tabla' ? 'tarjetas' : 'tabla')}
              title={view === 'tabla' ? 'Ver como tarjetas' : 'Ver como tabla'}
              aria-label={view === 'tabla' ? 'Ver como tarjetas' : 'Ver como tabla'}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-ink-2 transition hover:bg-canvas hover:text-ink sm:flex"
            >
              {view === 'tabla' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {showFilters && (
          <div className="border-b border-line bg-canvas/40 p-3 sm:p-4 anim-in">
            <FilterBar s={s} value={f} onChange={setF} keys={['material', 'dtype', 'brand', 'color', 'thickness', 'area']} />
          </div>
        )}
        {activeF.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2 sm:px-4">
            {activeF.map(([k, label, val]) => (
              <button
                key={k}
                onClick={() => setF({ ...f, [k]: undefined })}
                className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
                title={`Quitar filtro ${label}`}
              >
                {label}: {val}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button onClick={() => setF({})} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
              Limpiar
            </button>
          </div>
        )}
        {view === 'tarjetas' ? (
          rows.length ? (
            <div className="grid gap-3 p-4 pt-0 sm:grid-cols-2 xl:grid-cols-4">
              {rows.map(({ d, units, jobs, last }) => (
                <a key={d.id} href={'#/discos/' + d.id} className="rounded-2xl border border-line p-4 transition hover:border-brand hover:shadow-pop">
                  <div className="flex items-center gap-3">
                    <DiscIcon material={d.material} />
                    <div className="min-w-0 flex-1">
                      <DiscNumber d={d} />
                      <p className="text-xs text-ink-3">
                        {d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}
                      </p>
                    </div>
                    <DiscStatusBadge s={d.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    <Badge tone="brand">{nm(c.colors, d.color)}</Badge>
                    <Badge>{nm(c.thicknesses, d.thickness)}</Badge>
                    {d.area && <Badge tone={d.area === 'clinica' ? 'info' : 'mute'}>{nm(c.areas, d.area)}</Badge>}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Stat label="Trabajos" value={jobs} />
                    <Stat label="Unidades" value={units} />
                  </div>
                  <p className="mt-2 text-xs text-ink-3">Último fresado: {last ? fdate(last) : '—'}</p>
                </a>
              ))}
            </div>
          ) : (
            <Empty title="Sin discos" body="Ajusta la búsqueda o los filtros." />
          )
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.d.id}
            onRow={(r) => go('/discos/' + r.d.id)}
            columns={[
              {
                key: 'id',
                label: 'Disco',
                render: ({ d }) => (
                  <span className="flex items-center gap-2.5">
                    <DiscIcon material={d.material} className="h-8 w-8" />
                    <DiscNumber d={d} />
                  </span>
                ),
              },
              { key: 'st', label: 'Estado', render: ({ d }) => <DiscStatusBadge s={d.status} /> },
              {
                key: 'ref',
                label: 'Referencia',
                render: ({ d }) =>
                  d.reference ? <span className="text-sm">{referenceFull(s, d.reference)}</span> : <span className="text-xs text-ink-3">Sin referencia</span>,
              },
              { key: 'm', label: 'Material', render: ({ d }) => nm(c.materials, d.material) },
              { key: 'b', label: 'Marca', render: ({ d }) => nm(c.brands, d.brand) },
              { key: 'c', label: 'Color', render: ({ d }) => nm(c.colors, d.color) },
              { key: 't', label: 'Altura', render: ({ d }) => nm(c.thicknesses, d.thickness) },
              {
                key: 'a',
                label: 'Área',
                render: ({ d }) =>
                  d.area ? (
                    <Badge tone={d.area === 'clinica' ? 'info' : 'mute'}>{nm(c.areas, d.area)}</Badge>
                  ) : (
                    <span className="text-xs text-ink-3">Sin entregar</span>
                  ),
              },
              { key: 'j', label: 'Trabajos', align: 'right', render: (r) => r.jobs },
              { key: 'u', label: 'Unidades', align: 'right', render: (r) => <b>{r.units}</b> },
              { key: 'l', label: 'Último fresado', render: (r) => <span className="text-ink-2">{r.last ? fdate(r.last) : '—'}</span> },
            ]}
            mobileCard={({ d, units, jobs, last }) => (
              <div className="flex items-center gap-3">
                <DiscIcon material={d.material} />
                <div className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <DiscNumber d={d} />
                    <DiscStatusBadge s={d.status} />
                  </span>
                  <DiscSpecs s={s} d={d} compact />
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{units} u.</p>
                  <p className="text-[11px] text-ink-3">
                    {jobs} trabajos · {last ? fdate(last) : '—'}
                  </p>
                </div>
              </div>
            )}
          />
        )}
      </div>
      <Modal
        open={create}
        onClose={() => setCreate(false)}
        title="Registrar disco histórico"
        subtitle="Para discos con fresados pero sin ingreso documentado. No suma existencias al inventario disponible."
        size="lg"
      >
        <QuickDiscForm
          full
          onCancel={() => setCreate(false)}
          onCreated={(id) => {
            setCreate(false)
            go('/discos/' + id)
          }}
        />
      </Modal>
    </div>
  )
}

export function DiscDetail({ id }: { id: string }) {
  const { s, act, toast } = useApp()
  const d = findDisc(s, id)
  const [edit, setEdit] = useState(false)
  const [rec, setRec] = useState<MillingRecord | null>(null)
  const [assign, setAssign] = useState(false)
  const [ret, setRet] = useState(false)
  const [deliver, setDeliver] = useState(false)
  const [corr, setCorr] = useState<InventoryMovement | null>(null)
  if (!d) return <Empty icon={SearchX} title={`El disco ${id} no existe`} action={<Button onClick={() => go('/discos')}>Volver a discos</Button>} />
  const moves = movementsOf(s, d.id)
  const useDays = daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? today() : undefined))
  const st = discStats(s, d.id)
  const orders = [...new Set(st.recs.map((r) => r.orderId).filter(Boolean) as string[])]
  const patients = [...new Set(orders.map((o) => s.orders.find((x) => x.id === o)!.patient))]
  const clients = [...new Set(orders.map((o) => s.orders.find((x) => x.id === o)!.client))]
  const history = [
    ...st.recs.map((r) => ({
      kind: 'fresado' as const,
      id: r.id,
      date: r.milledAt ?? r.registeredAt,
      reg: r.registeredAt,
      milled: r.milledAt,
      orderId: r.orderId,
      proc: r.procedure,
      qty: r.qty,
      rec: r,
      note: r.source === 'historico' ? 'Histórico importado · ' + (r.historicSource ?? '') : r.notes,
    })),
    ...st.reps.map((r) => ({
      kind: 'reproceso' as const,
      id: r.id,
      date: r.date,
      reg: r.date,
      milled: r.date.slice(0, 10),
      orderId: r.orderId,
      proc: s.orders.find((o) => o.id === r.orderId)?.lines.find((l) => l.id === r.lineId)?.procedure ?? '',
      qty: r.qty,
      rec: null,
      note: 'Reproceso · ' + nm(s.catalogs.reasons, r.reason),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const procData = aggregate(s, 'physical', 'procedimiento', { disc: d.id })
  return (
    <div className="anim-in">
      <button
        onClick={() => (history.length && window.history.length > 1 ? window.history.back() : go('/discos'))}
        className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Discos
      </button>
      <div className="card mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <DiscIcon material={d.material} className="h-12 w-12" />
            <div>
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
                {d.number ?? <span className="text-ink-3">{PENDING_NUMBER}</span>}
                <DiscStatusBadge s={d.status} />
              </h1>
              <p className="text-xs text-ink-3">
                {d.reference ? referenceFull(s, d.reference) : 'Sin referencia de catálogo'}
                {d.notes && ' · ' + d.notes}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {d.status === 'disponible' && d.reference && (
              <Button variant="primary" icon={PackageMinus} onClick={() => setDeliver(true)}>
                Entregar esta referencia
              </Button>
            )}
            {d.status !== 'disponible' && (
              <Button icon={Hash} onClick={() => setAssign(true)}>
                {d.number ? 'Corregir número' : 'Asignar número'}
              </Button>
            )}
            {d.status === 'en_uso' && (
              <Button icon={Undo2} onClick={() => setRet(true)}>
                Registrar devolución
              </Button>
            )}
            <Button icon={PencilLine} onClick={() => setEdit(true)}>
              Editar características
            </Button>
          </div>
        </div>
        <div className="mt-4">
          <DiscSpecs s={s} d={d} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label="Trabajos registrados" value={st.jobs} />
          <Stat label="Unidades fresadas" value={st.units} />
          <Stat label="Órdenes" value={orders.length} />
          <Stat label="Reprocesos" value={st.reps.length} tone={st.reps.length ? 'warn' : undefined} />
          <Stat
            label={d.status === 'en_uso' ? 'Días en utilización' : 'Duración de utilización'}
            value={<span className="text-base">{useDays !== null ? `${useDays} días` : '—'}</span>}
          />
        </div>
      </div>
      <Card title="Ciclo de vida del disco" icon={Route} className="mb-4">
        <DiscLifecycle d={d} />
      </Card>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Ingreso y origen" icon={FileText}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-3">Origen</dt>
            <dd>{ORIGIN_LABEL_DISC[d.origin]}</dd>
            <dt className="text-ink-3">Fecha de ingreso</dt>
            <dd>{d.receivedAt ? fdate(d.receivedAt) : 'No documentada'}</dd>
            <dt className="text-ink-3">Proveedor</dt>
            <dd>{d.supplier ? nm(s.catalogs.suppliers, d.supplier) : (s.invoices.find((i) => i.id === d.invoiceId)?.supplier ?? '—')}</dd>
            <dt className="text-ink-3">Factura de compra</dt>
            <dd>{s.invoices.find((i) => i.id === d.invoiceId)?.number ?? '—'}</dd>
            <dt className="text-ink-3">Código comercial</dt>
            <dd>{s.catalogs.references.find((r) => r.id === d.reference)?.code ?? '—'}</dd>
          </dl>
        </Card>
        <Card title="Utilización" icon={Info}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-3">Estado actual</dt>
            <dd>
              <DiscStatusBadge s={d.status} />
            </dd>
            <dt className="text-ink-3">Entregado a</dt>
            <dd>
              {d.deliveredTo ?? '—'}
              {d.area ? ` · ${nm(s.catalogs.areas, d.area)}` : ''}
            </dd>
            <dt className="text-ink-3">Fecha de entrega</dt>
            <dd>{d.deliveredAt ? fdate(d.deliveredAt) : '—'}</dd>
            <dt className="text-ink-3">Fecha final</dt>
            <dd>{d.finishedAt ? fdate(d.finishedAt) : d.status === 'en_uso' ? 'En curso' : '—'}</dd>
            <dt className="text-ink-3">Motivo de retiro</dt>
            <dd>{d.retireReason ? nm(s.catalogs.retireReasons, d.retireReason) : '—'}</dd>
            <dt className="text-ink-3">Observaciones finales</dt>
            <dd>{d.finalNotes ?? '—'}</dd>
          </dl>
          {(d.status === 'retirado' || d.status === 'eliminado') && (
            <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-2">
              Disco {DISC_STATUS_LABEL[d.status].toLowerCase()}: no admite trabajos nuevos. Solo se aceptan registros retrospectivos con fecha de fresado dentro
              de su periodo de utilización.
            </p>
          )}
        </Card>
      </div>
      <Card title="Historial de movimientos" icon={History} pad={false} className="mb-4">
        {moves.length ? (
          <MovementsTable rows={moves} onCorrect={setCorr} pageSize={8} />
        ) : (
          <p className="p-4 text-sm text-ink-3">Sin movimientos de inventario.</p>
        )}
      </Card>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Historial completo de trabajos" icon={ClipboardList} pad={false}>
          {history.length ? (
            <DataTable
              rows={history}
              rowKey={(h) => h.id}
              pageSize={12}
              columns={[
                {
                  key: 'o',
                  label: 'Orden',
                  render: (h) =>
                    h.orderId ? (
                      <a href={'#/ordenes/' + h.orderId} onClick={(e) => e.stopPropagation()} className="font-bold text-accent-600 hover:underline">
                        {h.orderId}
                      </a>
                    ) : (
                      <Badge tone="mute">Histórico</Badge>
                    ),
                },
                {
                  key: 'p',
                  label: 'Paciente',
                  render: (h) => {
                    const o = s.orders.find((x) => x.id === h.orderId)
                    return o ? patientName(s, o.patient) : '—'
                  },
                },
                {
                  key: 'c',
                  label: 'Cliente',
                  render: (h) => {
                    const o = s.orders.find((x) => x.id === h.orderId)
                    return <span className="text-ink-2">{o ? clientName(s, o.client) : '—'}</span>
                  },
                },
                {
                  key: 'pr',
                  label: 'Procedimiento',
                  render: (h) => (
                    <span className="flex items-center gap-1.5">
                      {procName(s, h.proc)}
                      {h.kind === 'reproceso' && <Badge tone="warn">Reproceso</Badge>}
                    </span>
                  ),
                },
                { key: 'q', label: 'Cant.', align: 'right', render: (h) => <b>{h.qty}</b> },
                { key: 'f', label: 'Fresado', render: (h) => (h.milled ? fdate(h.milled) : <span className="text-ink-3">sin fecha</span>) },
                { key: 'r', label: 'Registro', render: (h) => <span className="text-xs text-ink-3">{fdatetime(h.reg)}</span> },
                {
                  key: 'a',
                  label: '',
                  render: (h) =>
                    h.rec ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation()
                          setRec(h.rec)
                        }}
                      >
                        Corregir
                      </Button>
                    ) : null,
                },
              ]}
              mobileCard={(h) => (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      {h.qty} × {procName(s, h.proc)}
                    </span>
                    {h.orderId ? (
                      <a href={'#/ordenes/' + h.orderId} className="text-sm font-bold text-brand">
                        {h.orderId}
                      </a>
                    ) : (
                      <Badge tone="mute">Histórico</Badge>
                    )}
                  </div>
                  <p className="text-xs text-ink-3">
                    {(() => {
                      const o = s.orders.find((x) => x.id === h.orderId)
                      return o ? `${patientName(s, o.patient)} · ${clientName(s, o.client)}` : h.note
                    })()}
                  </p>
                  <p className="text-xs text-ink-3">
                    Fresado {h.milled ? fdate(h.milled) : 'sin fecha'} · registro {fdatetime(h.reg)}
                  </p>
                  {h.kind === 'reproceso' && (
                    <Badge tone="warn" className="mt-1">
                      {h.note}
                    </Badge>
                  )}
                </div>
              )}
            />
          ) : (
            <Empty icon={Disc3} title="Este disco aún no tiene trabajos" body="Aparecerán aquí cuando se registre un fresado." />
          )}
        </Card>
        <div className="space-y-4">
          <ChartCard title="Procedimientos en este disco" icon={Layers} exportName={`procedimientos_disco_${(d.number ?? 'sin_numero').replace('#', '')}`}>
            <SimpleChart data={procData} type="donut" unit="u." height={230} />
          </ChartCard>
          <Card title="Órdenes asociadas" icon={ClipboardList}>
            {orders.length ? (
              <div className="flex flex-wrap gap-1.5">
                {orders.map((o) => {
                  const ord = s.orders.find((x) => x.id === o)!
                  return (
                    <a
                      key={o}
                      href={'#/ordenes/' + o}
                      className="flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-xs font-semibold hover:border-brand"
                    >
                      {o}
                      <VerifBadge s={orderStatus(s, ord)} />
                    </a>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-ink-3">Solo registros históricos.</p>
            )}
          </Card>
          <Card title="Pacientes relacionados" icon={Users}>
            <p className="text-sm text-ink-2">{patients.map((p) => patientName(s, p)).join(' · ') || '—'}</p>
          </Card>
          <Card title="Clientes o doctores" icon={Stethoscope}>
            <p className="text-sm text-ink-2">{clients.map((c) => clientName(s, c)).join(' · ') || '—'}</p>
          </Card>
          {st.reps.length > 0 && (
            <Card title="Reprocesos asociados" icon={RotateCcw}>
              {st.reps.map((r) => (
                <p key={r.id} className="text-sm">
                  <a href={'#/ordenes/' + r.orderId + '?tab=reprocesos'} className="font-semibold text-brand">
                    {r.orderId}
                  </a>{' '}
                  · {r.qty} u. · {nm(s.catalogs.reasons, r.reason)} · {fdate(r.date)}
                </p>
              ))}
            </Card>
          )}
        </div>
      </div>
      <EditDiscModal
        open={edit}
        disc={d}
        onClose={() => setEdit(false)}
        onSave={(nd, reason) => {
          act.updateDisc(nd, reason)
          toast({ tone: 'ok', title: 'Disco actualizado' })
        }}
      />
      <CorrectRecordModal record={rec} onClose={() => setRec(null)} />
      {assign && <AssignNumberModal disc={d} onClose={() => setAssign(false)} />}
      <ReturnModal open={ret} onClose={() => setRet(false)} discId={d.id} />
      <DeliverModal open={deliver} onClose={() => setDeliver(false)} initialRef={d.reference} />
      <CorrectMovementModal movement={corr} onClose={() => setCorr(null)} />
    </div>
  )
}

function EditDiscModal({ open, disc, onClose, onSave }: { open: boolean; disc: Disc; onClose: () => void; onSave: (d: Disc, reason: string) => void }) {
  const { s } = useApp()
  const [d, setD] = useState(disc)
  const [confirm, setConfirm] = useState(false)
  React.useEffect(() => {
    if (open) setD(disc)
  }, [open, disc])
  const c = s.catalogs
  const opt = (l: { id: string; name: string }[]) => l.map((x) => ({ value: x.id, label: x.name }))
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Editar disco ${disc.number ?? ''}`.trim()}
      subtitle="El número se cambia con «Corregir número»"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={() => setConfirm(true)}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Material">
          <Select value={d.material} onChange={(v) => setD({ ...d, material: v })} options={opt(c.materials)} />
        </Field>
        <Field label="Marca">
          <Select value={d.brand} onChange={(v) => setD({ ...d, brand: v })} options={opt(c.brands)} />
        </Field>
        <Field label="Color">
          <Select value={d.color} onChange={(v) => setD({ ...d, color: v })} options={opt(c.colors)} />
        </Field>
        <Field label="Altura">
          <Select value={d.thickness} onChange={(v) => setD({ ...d, thickness: v })} options={opt(c.thicknesses)} />
        </Field>
        <Field label="Área">
          <Select value={d.area} onChange={(v) => setD({ ...d, area: v })} options={opt(c.areas)} />
        </Field>
        <Field label="Observaciones">
          <input className="input" value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value || undefined })} />
        </Field>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        requireReason
        title="Confirmar cambios del disco"
        body="Los cambios afectan a las estadísticas de todos los trabajos de este disco."
        onConfirm={(r) => {
          onSave(d, r)
          onClose()
        }}
      />
    </Modal>
  )
}
