// ===== Inventario de discos: existencias por referencia, utilización, retiros y movimientos =====
import React, { useEffect, useMemo, useState } from 'react'
import {
  Boxes,
  SlidersHorizontal,
  X,
  PackagePlus,
  PackageMinus,
  Undo2,
  Disc3,
  Archive,
  PackageX,
  History,
  Hash,
  ListChecks,
  TriangleAlert,
  Receipt,
  FileText,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import type { Disc, Filters, InventoryMovement } from '../models/types'
import { useApp, go } from '../store/store'
import { Badge, Button, DataTable, Empty, Kpi, PageHeader, SearchInput, Segmented, Select, Tabs, cx } from '../components/ui'
import { FilterBar, PRESETS } from '../components/FilterBar'
import { DiscNumber, DiscStatusBadge, nm } from '../components/domain'
import { StockFromApi } from '../components/StockFromApi'
import { USE_API } from '../services/dataSource'
import { AssignNumberModal, CorrectMovementModal, DeliverModal, IntakeModal, MovementsTable, ReturnModal, StockBadge } from '../components/inventory'
import { DISC_STATUS_LABEL, PENDING_NUMBER, STOCK_LABEL, type StockState, daysBetween, discUsage, referenceFull, stockLevels } from '../domain/inventory'
import { fdate, today } from '../domain/labels'

type Tab = 'disponible' | 'uso' | 'retirados' | 'movimientos' | 'facturas'
type StockFilter = 'todas' | StockState | 'reponer'
const shift = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

/** Aplica los filtros del inventario a un disco (características propias o de su referencia). */
function discMatches(s: ReturnType<typeof useApp>['s'], d: Disc, f: Filters) {
  const r = s.catalogs.references.find((x) => x.id === d.reference)
  return (
    (!f.material || d.material === f.material) &&
    (!f.brand || d.brand === f.brand) &&
    (!f.color || d.color === f.color) &&
    (!f.thickness || d.thickness === f.thickness) &&
    (!f.dtype || (d.type ?? r?.type) === f.dtype) &&
    (!f.reference || d.reference === f.reference) &&
    (!f.area || d.area === f.area)
  )
}
const inPeriod = (date: string | undefined, f: Filters) => !!date && (!f.from || date >= f.from) && (!f.to || date <= f.to)

export function InventoryPage({ tab: initialTab, estado, ingreso, entrega }: { tab?: string; estado?: string; ingreso?: string; entrega?: string }) {
  const { s } = useApp()
  const [tab, setTab] = useState<Tab>((initialTab as Tab) || 'disponible')
  const [stockF, setStockF] = useState<StockFilter>((estado as StockFilter) || 'todas')
  useEffect(() => {
    if (initialTab) setTab(initialTab as Tab)
  }, [initialTab])
  useEffect(() => {
    if (estado) {
      setStockF(estado as StockFilter)
      setTab('disponible')
    }
  }, [estado])
  const [f, setF] = useState<Filters>({ from: shift(30) })
  const [q, setQ] = useState('')
  const [intake, setIntake] = useState<null | { ref?: string }>(null)
  const [deliver, setDeliver] = useState<null | { ref?: string }>(null)
  const [ret, setRet] = useState<null | { id?: string }>(null)
  const [assign, setAssign] = useState<Disc | null>(null)
  const [correct, setCorrect] = useState<InventoryMovement | null>(null)
  // Accesos directos desde el dashboard: #/inventario?ingreso=<referencia> · ?entrega=<referencia>
  useEffect(() => {
    if (ingreso !== undefined) setIntake({ ref: ingreso || undefined })
  }, [ingreso])
  useEffect(() => {
    if (entrega !== undefined) setDeliver({ ref: entrega || undefined })
  }, [entrega])

  const fc: Filters = { ...f, from: undefined, to: undefined }
  const discs = useMemo(() => s.discs.filter((d) => discMatches(s, d, fc)), [s, f]) // eslint-disable-line
  const movs = useMemo(
    () =>
      s.movements.filter((m) => {
        if (!inPeriod(m.date, f)) return false
        if (fc.reference && m.reference !== fc.reference) return false
        const ds = m.discIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
        return ds.length === 0 || ds.some((d) => discMatches(s, d, fc))
      }),
    [s, f],
  ) // eslint-disable-line
  const levels = stockLevels(s).filter(
    ({ r }) =>
      (!fc.reference || r.id === fc.reference) &&
      (!fc.material || r.material === fc.material) &&
      (!fc.brand || r.brand === fc.brand) &&
      (!fc.dtype || r.type === fc.dtype) &&
      (!fc.color || r.color === fc.color) &&
      (!fc.thickness || r.thickness === fc.thickness),
  )

  const k = {
    disponibles: levels.reduce((a, x) => a + x.qty, 0),
    uso: discs.filter((d) => d.status === 'en_uso').length,
    retirados: discs.filter((d) => d.status === 'retirado' || d.status === 'eliminado').length,
    bajo: levels.filter((x) => x.state === 'bajo').length,
    agotado: levels.filter((x) => x.state === 'agotado').length,
  }
  const periodTxt = f.from || f.to ? `${f.from ? fdate(f.from) : 'inicio'} – ${f.to ? fdate(f.to) : 'hoy'}` : 'todo el historial'
  const tq = q
    .trim()
    .toLowerCase()
    .replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
    .replace(/^#/, '')
  const text = (d: Disc) =>
    [(d.number ?? PENDING_NUMBER).replace(/^#/, ''), referenceFull(s, d.reference), nm(s.catalogs.materials, d.material), d.deliveredTo ?? '']
      .join(' ')
      .toLowerCase()
  const byText = (d: Disc) => !tq || text(d).includes(tq)
  const showStock = (st: StockFilter) => {
    setStockF(st)
    setTab('disponible')
  }
  const [showFilters, setShowFilters] = useState(false)
  const c = s.catalogs
  const FDEF: [keyof Filters, string, (id: string) => string][] = [
    ['material', 'Material', (id) => nm(c.materials, id)],
    ['dtype', 'Tipo', (id) => nm(c.discTypes, id)],
    ['brand', 'Marca', (id) => nm(c.brands, id)],
    ['color', 'Color', (id) => nm(c.colors, id)],
    ['thickness', 'Altura', (id) => nm(c.thicknesses, id)],
    ['reference', 'Referencia', (id) => referenceFull(s, id)],
  ]
  const activeF = FDEF.filter(([key]) => f[key]).map(([key, label, name]) => [key, label, name(f[key] as string)] as const)
  const periodId = PRESETS.find((x) => (x.from() || undefined) === f.from && !f.to)?.id ?? 'todo'
  const sc = (st: StockFilter) => levels.filter((x) => st === 'todas' || (st === 'reponer' ? x.state !== 'disponible' : x.state === st)).length
  const stockOpts: { value: StockFilter; label: string }[] = [
    { value: 'todas', label: `Todas (${sc('todas')})` },
    { value: 'reponer', label: `Necesitan reposición (${sc('reponer')})` },
    { value: 'disponible', label: `${STOCK_LABEL.disponible} (${sc('disponible')})` },
    { value: 'bajo', label: `${STOCK_LABEL.bajo} (${sc('bajo')})` },
    { value: 'agotado', label: `${STOCK_LABEL.agotado} (${sc('agotado')})` },
  ]

  return (
    <div className="anim-in">
      <PageHeader
        title="Inventario de discos"
        subtitle="Existencias por referencia, entregas a fresado, utilización y retiro."
        actions={
          <>
            <Button icon={Undo2} onClick={() => setRet({})}>
              Registrar devolución
            </Button>
            <Button icon={PackageMinus} onClick={() => setDeliver({})}>
              Entregar disco
            </Button>
            <Button variant="primary" icon={PackagePlus} onClick={() => setIntake({})}>
              Registrar ingreso
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          label="Disponibles"
          value={k.disponibles}
          icon={Boxes}
          tone="ok"
          hint="Discos nuevos en bodega"
          onClick={() => showStock('todas')}
          active={tab === 'disponible' && stockF === 'todas'}
        />
        <Kpi label="En utilización" value={k.uso} icon={Disc3} tone="brand" hint="Entregados a fresado" onClick={() => setTab('uso')} active={tab === 'uso'} />
        <Kpi
          label="Retirados"
          value={k.retirados}
          icon={Archive}
          hint="Terminados o eliminados"
          onClick={() => setTab('retirados')}
          active={tab === 'retirados'}
        />
        <Kpi
          label="Por reponer"
          value={k.bajo + k.agotado}
          icon={k.agotado ? PackageX : TriangleAlert}
          tone={k.agotado ? 'bad' : k.bajo ? 'warn' : 'ok'}
          hint={k.bajo + k.agotado ? `${k.agotado} agotada(s) · ${k.bajo} stock bajo` : 'Existencias suficientes'}
          onClick={() => showStock('reponer')}
          active={tab === 'disponible' && stockF === 'reponer'}
        />
      </div>

      <div className="card">
        <div className="border-b border-line px-3 pt-3 sm:px-4 sm:pt-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'disponible', label: 'Existencias por referencia', count: levels.length, icon: Boxes },
              { value: 'uso', label: 'Discos en utilización', count: k.uso, icon: Disc3 },
              { value: 'retirados', label: 'Discos retirados', count: k.retirados, icon: Archive },
              { value: 'movimientos', label: 'Movimientos', count: movs.length, icon: History },
              { value: 'facturas', label: 'Facturas de compra', count: s.invoices.length, icon: Receipt },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
          {tab === 'movimientos' || tab === 'facturas' ? (
            <label className="sm:w-56">
              <span className="label sm:hidden">Periodo</span>
              <Select
                aria-label="Periodo"
                value={periodId}
                onChange={(v) => setF({ ...f, from: PRESETS.find((x) => x.id === v)?.from() || undefined, to: undefined })}
                options={PRESETS.map((x) => ({ value: x.id, label: x.label }))}
              />
            </label>
          ) : (
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder={tab === 'disponible' ? 'Buscar referencia, ej.: 98×18 A2' : 'Número (#252), referencia…'}
              className="flex-1"
            />
          )}
          <div className="flex flex-1 items-end justify-end gap-2 sm:items-center">
            {tab === 'disponible' && (
              <label className="min-w-0 flex-1 sm:hidden">
                <span className="label">Estado de existencias</span>
                <Select value={stockF} onChange={(v) => setStockF((v || 'todas') as StockFilter)} options={stockOpts} />
              </label>
            )}
            <Button
              icon={SlidersHorizontal}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              className={cx('shrink-0', activeF.length > 0 && 'border-brand text-brand')}
            >
              Filtros{activeF.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{activeF.length}</span>}
            </Button>
          </div>
        </div>
        {showFilters && (
          <div className="border-b border-line bg-canvas/40 p-3 sm:p-4 anim-in">
            <FilterBar
              s={s}
              value={fc}
              onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
              keys={['material', 'dtype', 'brand', 'color', 'thickness', 'reference']}
            />
          </div>
        )}
        {activeF.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2 sm:px-4">
            {activeF.map(([key, label, val]) => (
              <button
                key={key}
                onClick={() => setF({ ...f, [key]: undefined })}
                title={`Quitar filtro ${label}`}
                className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
              >
                {label}: {val}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button onClick={() => setF({ from: f.from, to: f.to })} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
              Limpiar
            </button>
          </div>
        )}
        {tab === 'disponible' && USE_API && <StockFromApi onlyLow={stockF === 'reponer'} />}
        {tab === 'disponible' && !USE_API && (
          <StockTab
            levels={levels}
            q={tq}
            filter={stockF}
            setFilter={setStockF}
            onDeliver={(ref) => setDeliver({ ref })}
            onIntake={(ref) => setIntake({ ref })}
          />
        )}
        {tab === 'uso' && <InUseTab rows={discs.filter((d) => d.status === 'en_uso' && byText(d))} onAssign={setAssign} onReturn={(id) => setRet({ id })} />}
        {tab === 'retirados' && <RetiredTab rows={discs.filter((d) => (d.status === 'retirado' || d.status === 'eliminado') && byText(d))} />}
        {tab === 'facturas' && <InvoicesTab f={f} />}
        {tab === 'movimientos' && (
          <div className="p-0">
            <div className="px-4 py-2 text-xs text-ink-3">
              {movs.length} movimientos · {periodTxt}. Las correcciones conservan el valor anterior y su justificación.
            </div>
            <MovementsTable rows={[...movs].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))} onCorrect={setCorrect} />
          </div>
        )}
      </div>

      <IntakeModal
        open={!!intake}
        initialRef={intake?.ref}
        onClose={() => {
          setIntake(null)
          if (ingreso !== undefined) go('/inventario')
        }}
        onDone={() => setTab('disponible')}
      />
      <DeliverModal
        open={!!deliver}
        initialRef={deliver?.ref}
        onClose={() => {
          setDeliver(null)
          if (entrega !== undefined) go('/inventario')
        }}
      />
      <ReturnModal open={!!ret} onClose={() => setRet(null)} discId={ret?.id} />
      <AssignNumberModal disc={assign} onClose={() => setAssign(null)} />
      <CorrectMovementModal movement={correct} onClose={() => setCorrect(null)} />
    </div>
  )
}

// ---------- Existencias: una fila por referencia ----------
function StockTab({
  levels,
  q,
  filter,
  setFilter,
  onDeliver,
  onIntake,
}: {
  levels: ReturnType<typeof stockLevels>
  q: string
  filter: StockFilter
  setFilter: (f: StockFilter) => void
  onDeliver: (ref: string) => void
  onIntake: (ref: string) => void
}) {
  const { s } = useApp()
  const c = s.catalogs
  const rows = levels
    .filter((x) => filter === 'todas' || (filter === 'reponer' ? x.state !== 'disponible' : x.state === filter))
    .filter(({ r }) => !q || [r.name, referenceFull(s, r.id), r.code ?? '', nm(c.materials, r.material)].join(' ').toLowerCase().includes(q))
    .sort(
      (a, b) =>
        (a.state === 'agotado' ? 0 : a.state === 'bajo' ? 1 : 2) - (b.state === 'agotado' ? 0 : b.state === 'bajo' ? 1 : 2) || a.r.name.localeCompare(b.r.name),
    )
  const count = (st: StockFilter) => levels.filter((x) => st === 'todas' || (st === 'reponer' ? x.state !== 'disponible' : x.state === st)).length
  const actions = (refId: string, qty: number) => (
    <span className="flex justify-end gap-1" role="presentation" onClick={(e) => e.stopPropagation()}>
      <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => onIntake(refId)}>
        Ingreso
      </Button>
      <Button size="sm" icon={PackageMinus} disabled={!qty} onClick={() => onDeliver(refId)}>
        Entregar
      </Button>
    </span>
  )
  return (
    <div>
      <div className="hidden flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex">
        <Segmented
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'todas', label: `Todas (${count('todas')})` },
            { value: 'reponer', label: `Necesitan reposición (${count('reponer')})` },
            { value: 'disponible', label: `${STOCK_LABEL.disponible} (${count('disponible')})` },
            { value: 'bajo', label: `${STOCK_LABEL.bajo} (${count('bajo')})` },
            { value: 'agotado', label: `${STOCK_LABEL.agotado} (${count('agotado')})` },
          ]}
        />
        <span className="text-xs text-ink-3">
          {rows.reduce((a, x) => a + x.qty, 0)} discos disponibles en {rows.length} referencias
        </span>
      </div>
      <DataTable
        rows={rows}
        rowKey={(x) => x.r.id}
        empty={q ? `Ninguna referencia coincide con «${q}».` : 'No hay referencias en este estado.'}
        columns={[
          {
            key: 'r',
            label: 'Referencia',
            render: ({ r }) => (
              <span>
                <b>{r.name}</b>
                <span className="block text-xs text-ink-3">
                  {nm(c.diameters, r.diameter)} · altura {nm(c.thicknesses, r.thickness)} · color {nm(c.colors, r.color)}
                </span>
              </span>
            ),
          },
          { key: 'm', label: 'Material', render: ({ r }) => nm(c.materials, r.material) },
          { key: 'b', label: 'Marca', render: ({ r }) => nm(c.brands, r.brand) },
          { key: 't', label: 'Tipo', render: ({ r }) => nm(c.discTypes, r.type) },
          { key: 'q', label: 'Disponibles', align: 'right', render: ({ qty }) => <b className="text-base">{qty}</b> },
          {
            key: 'min',
            label: 'Mínimo',
            align: 'right',
            render: ({ min, r }) => (
              <span className="text-ink-2" title={r.minStock === undefined ? 'Mínimo general' : 'Mínimo propio de la referencia'}>
                {min}
                {r.minStock === undefined && <span className="text-ink-3">*</span>}
              </span>
            ),
          },
          { key: 's', label: 'Estado', render: ({ qty, min }) => <StockBadge qty={qty} min={min} /> },
          { key: 'a', label: '', render: ({ r, qty }) => actions(r.id, qty) },
        ]}
        mobileCard={({ r, qty, min }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <b>
                {r.name}{' '}
                <span className="font-normal text-ink-2">
                  · {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
                </span>
              </b>
              <StockBadge qty={qty} min={min} />
            </div>
            <p className="text-xs text-ink-3">
              {nm(c.materials, r.material)} · {nm(c.thicknesses, r.thickness)} · {nm(c.colors, r.color)}
            </p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-sm">
                <b className="text-lg">{qty}</b> disponibles · mínimo {min}
              </span>
              {actions(r.id, qty)}
            </div>
          </div>
        )}
      />
      <p className="px-4 py-2 text-[11px] text-ink-3">
        * Mínimo general ({s.settings.inventory.minStock}). Puedes personalizarlo por referencia en Configuración › Catálogos › Stock mínimo.
      </p>
    </div>
  )
}

// ---------- Discos en utilización ----------
function InUseTab({ rows, onAssign, onReturn }: { rows: Disc[]; onAssign: (d: Disc) => void; onReturn: (id: string) => void }) {
  const { s } = useApp()
  const c = s.catalogs
  const data = rows
    .map((d) => ({ d, u: discUsage(s, d.id), days: daysBetween(d.deliveredAt, today()) }))
    .sort((a, b) => (b.d.deliveredAt ?? '').localeCompare(a.d.deliveredAt ?? ''))
  const pend = data.filter((x) => !x.d.number).length
  const actions = (d: Disc) => (
    <span className="flex flex-wrap justify-end gap-1" role="presentation" onClick={(e) => e.stopPropagation()}>
      <Button size="sm" variant="ghost" icon={ListChecks} onClick={() => go('/discos/' + d.id)}>
        Historial
      </Button>
      <Button size="sm" variant="ghost" icon={Hash} onClick={() => onAssign(d)}>
        {d.number ? 'Corregir número' : 'Asignar número'}
      </Button>
      <Button size="sm" variant="ghost" icon={Undo2} onClick={() => onReturn(d.id)}>
        Devolución
      </Button>
    </span>
  )
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">
        {rows.length} discos en utilización{pend ? ` · ${pend} registro(s) anterior(es) sin número: asígnalo para poder usarlos en verificaciones` : ''}
      </div>
      <DataTable
        rows={data}
        rowKey={(x) => x.d.id}
        onRow={(x) => go('/discos/' + x.d.id)}
        empty="No hay discos en utilización con estos filtros."
        columns={[
          { key: 'n', label: 'Número', render: ({ d }) => <DiscNumber d={d} /> },
          {
            key: 'r',
            label: 'Referencia',
            render: ({ d }) =>
              d.reference ? (
                <span className="text-sm">{referenceFull(s, d.reference)}</span>
              ) : (
                <span className="text-xs text-ink-3">
                  Sin referencia · {nm(c.colors, d.color)} {nm(c.thicknesses, d.thickness)}
                </span>
              ),
          },
          { key: 'm', label: 'Material', render: ({ d }) => nm(c.materials, d.material) },
          { key: 'b', label: 'Marca / tipo', render: ({ d }) => `${nm(c.brands, d.brand)}${d.type ? ' ' + nm(c.discTypes, d.type) : ''}` },
          { key: 'i', label: 'Entrega', render: ({ d }) => (d.deliveredAt ? fdate(d.deliveredAt) : <span className="text-ink-3">Sin fecha</span>) },
          {
            key: 'p',
            label: 'Recibe / área',
            render: ({ d }) => (
              <span className="text-sm">
                {d.deliveredTo ?? '—'}
                <span className="block text-xs text-ink-3">{nm(c.areas, d.area)}</span>
              </span>
            ),
          },
          { key: 'd', label: 'Días', align: 'right', render: ({ days }) => days ?? '—' },
          { key: 'u', label: 'Unidades', align: 'right', render: ({ u }) => <b>{u.units}</b> },
          { key: 'o', label: 'Órdenes', align: 'right', render: ({ u }) => u.orders.length },
          { key: 'a', label: '', render: ({ d }) => actions(d) },
        ]}
        mobileCard={({ d, u, days }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <DiscNumber d={d} />
              <DiscStatusBadge s={d.status} />
            </div>
            <p className="text-sm">{d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}</p>
            <p className="text-xs text-ink-3">
              Desde {fdate(d.deliveredAt)} ({days ?? '—'} días) · {d.deliveredTo ?? '—'} · {nm(c.areas, d.area)} · {u.units} u. en {u.orders.length} órdenes
            </p>
            <div className="mt-1">{actions(d)}</div>
          </div>
        )}
      />
    </div>
  )
}

// ---------- Discos retirados ----------
function RetiredTab({ rows }: { rows: Disc[] }) {
  const { s } = useApp()
  const c = s.catalogs
  const data = rows
    .map((d) => ({ d, u: discUsage(s, d.id), days: daysBetween(d.deliveredAt, d.finishedAt) }))
    .sort((a, b) => (b.d.finishedAt ?? '').localeCompare(a.d.finishedAt ?? ''))
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">
        {rows.length} discos retirados. Conservan su historial y sus trabajos; no vuelven a las existencias disponibles.
      </div>
      <DataTable
        rows={data}
        rowKey={(x) => x.d.id}
        onRow={(x) => go('/discos/' + x.d.id)}
        empty="No hay discos retirados con estos filtros."
        columns={[
          { key: 'n', label: 'Número', render: ({ d }) => <DiscNumber d={d} /> },
          {
            key: 'r',
            label: 'Referencia',
            render: ({ d }) =>
              d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)} ${nm(c.colors, d.color)}`,
          },
          { key: 'i', label: 'Entrega', render: ({ d }) => fdate(d.deliveredAt) },
          { key: 'f', label: 'Fin', render: ({ d }) => (d.finishedAt ? fdate(d.finishedAt) : <span className="text-ink-3">Sin fecha</span>) },
          { key: 'd', label: 'Duración', align: 'right', render: ({ days }) => (days !== null ? `${days} d` : '—') },
          { key: 'u', label: 'Unidades', align: 'right', render: ({ u }) => <b>{u.units}</b> },
          { key: 'j', label: 'Trabajos', align: 'right', render: ({ u }) => u.jobs },
          { key: 'm', label: 'Motivo', render: ({ d }) => (d.retireReason ? nm(c.retireReasons, d.retireReason) : '—') },
          { key: 'st', label: 'Estado', render: ({ d }) => <DiscStatusBadge s={d.status} /> },
        ]}
        mobileCard={({ d, u, days }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <DiscNumber d={d} />
              <DiscStatusBadge s={d.status} />
            </div>
            <p className="text-sm">{d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}</p>
            <p className="text-xs text-ink-3">
              {fdate(d.deliveredAt)} → {d.finishedAt ? fdate(d.finishedAt) : 'sin fecha'}
              {days !== null ? ` (${days} días)` : ''} · {u.units} u. · {u.jobs} trabajos
            </p>
          </div>
        )}
      />
    </div>
  )
}
export { Badge }

/** Facturas de compra: cada ingreso con su número, proveedor, documento y el estado actual de sus discos. */
function InvoicesTab({ f }: { f: Filters }) {
  const { s } = useApp()
  const [open, setOpen] = useState<string | null>(null)
  const rows = s.invoices
    .filter((i) => inPeriod(i.date, f) && (!f.reference || i.lines.some((l) => l.reference === f.reference)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">{rows.length} factura(s) de compra en el periodo</div>
      {!rows.length ? (
        <Empty icon={Receipt} title="Sin facturas en el periodo" body="Amplía el periodo o registra un ingreso con su número de factura." />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((inv) => {
            const units = inv.unitIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
            const counts = (['disponible', 'en_uso', 'retirado', 'eliminado'] as const)
              .map((st) => [st, units.filter((u) => u.status === st).length] as const)
              .filter(([, n]) => n)
            const numbered = units.filter((u) => u.status !== 'disponible')
            const isOpen = open === inv.id
            return (
              <li key={inv.id}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : inv.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
                  aria-expanded={isOpen}
                >
                  {isOpen ? <ChevronDown className="h-4 w-4 text-ink-3" /> : <ChevronRight className="h-4 w-4 text-ink-3" />}
                  <FileText className="h-5 w-5 text-brand" />
                  <span className="min-w-0 flex-1">
                    <b>{inv.number ?? 'Sin número de factura'}</b>
                    {inv.source === 'importacion' && (
                      <Badge tone="info" className="ml-2">
                        Importada
                      </Badge>
                    )}
                    <span className="block text-xs text-ink-3">
                      {fdate(inv.date)} · {inv.supplier ?? 'Proveedor no indicado'}
                      {inv.document ? ` · ${inv.document}` : ''}
                    </span>
                  </span>
                  <span className="text-sm">
                    <b>{units.length}</b> discos
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {counts.map(([st, n]) => (
                      <Badge key={st} tone={st === 'disponible' ? 'ok' : st === 'en_uso' ? 'brand' : 'mute'}>
                        {n} {DISC_STATUS_LABEL[st].toLowerCase()}
                      </Badge>
                    ))}
                  </span>
                </button>
                {isOpen && (
                  <div className="bg-canvas/60 px-4 pb-3 pl-12 text-sm">
                    <p className="mb-2 text-xs text-ink-3">
                      {inv.lines.map((l) => `${l.qty} × ${referenceFull(s, l.reference)}`).join(' · ')}
                      {inv.notes ? ` · ${inv.notes}` : ''}
                    </p>
                    {numbered.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {numbered.map((u) => (
                          <a key={u.id} href={'#/discos/' + u.id} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs hover:border-brand">
                            <b>{u.number ?? PENDING_NUMBER}</b> · {DISC_STATUS_LABEL[u.status]}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-3">Todos los discos de esta factura siguen disponibles en inventario.</p>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
