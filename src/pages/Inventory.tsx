// ===== Inventario de discos: existencias por referencia, utilización, retiros y movimientos =====
import { useEffect, useMemo, useState } from 'react'
import { Boxes, PackagePlus, PackageMinus, Undo2, Disc3, Archive, PackageX, History, TriangleAlert, Receipt } from 'lucide-react'
import type { Disc, Filters, InventoryMovement } from '../models/types'
import { useApp, go } from '../store/store'
import { Button, Kpi, PageHeader, SearchInput, Select, Tabs } from '../components/ui'
import { FilterBar, PRESETS } from '../components/FilterBar'
import { ActiveFilterChips, FiltersButton } from '../components/ActiveFilters'
import { nm } from '../components/domain'
import { StockFromApi } from '../components/StockFromApi'
import { DeliverFormApi, InUseFromApi, IntakeFormApi, IntakesFromApi, ReturnFormApi } from '../components/inventory-api'
import type { DiscApi } from '../services/queries/discs'
import { returnSummary } from '../domain/returnDraft'
import { USE_API } from '../services/dataSource'
import {
  AssignNumberModal,
  CorrectMovementModal,
  DeliverModal,
  InUseTab,
  IntakeModal,
  InvoicesTab,
  MovementsTable,
  RetiredTab,
  ReturnModal,
  StockTab,
  stockFilterOptions,
} from '../components/inventory'
import { referenceFull } from '../domain/inventory'
import { filterStockLevels } from '../domain/inventoryReports'
import { discMatches, discMatchesText, filterMovements, inventoryKpis, type StockFilter } from '../domain/inventoryView'
import { normalizeQuery } from '../domain/discs'
import { fdate } from '../domain/labels'

type Tab = 'disponible' | 'uso' | 'retirados' | 'movimientos' | 'facturas'

export function InventoryPage({ tab: initialTab, estado, ingreso, entrega }: { tab?: string; estado?: string; ingreso?: string; entrega?: string }) {
  const { s, toast } = useApp()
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
  const [f, setF] = useState<Filters>({ from: PRESETS[0].from() })
  const [q, setQ] = useState('')
  const [intake, setIntake] = useState<null | { ref?: string }>(null)
  const closeDeliver = () => {
    setDeliver(null)
    if (entrega !== undefined) go('/inventario')
  }
  const closeIntake = () => {
    setIntake(null)
    if (ingreso !== undefined) go('/inventario')
  }
  const [deliver, setDeliver] = useState<null | { ref?: string }>(null)
  const [ret, setRet] = useState<null | { id?: string }>(null)
  const [retApi, setRetApi] = useState<null | { disc?: DiscApi }>(null)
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
  const movs = useMemo(() => filterMovements(s, f), [s, f])
  const levels = filterStockLevels(s, fc)
  const k = inventoryKpis(levels, discs)
  const periodTxt = f.from || f.to ? `${f.from ? fdate(f.from) : 'inicio'} – ${f.to ? fdate(f.to) : 'hoy'}` : 'todo el historial'
  const tq = normalizeQuery(q)
  const byText = (d: Disc) => discMatchesText(s, d, tq)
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
  const stockOpts = stockFilterOptions(levels)

  return (
    <div className="anim-in">
      <PageHeader
        title="Inventario de discos"
        subtitle="Existencias por referencia, entregas a fresado, utilización y retiro."
        actions={
          <>
            <Button icon={Undo2} onClick={() => (USE_API ? setRetApi({}) : setRet({}))}>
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
              { value: 'uso', label: 'Discos en utilización', count: USE_API ? undefined : k.uso, icon: Disc3 },
              { value: 'retirados', label: 'Discos retirados', count: k.retirados, icon: Archive },
              { value: 'movimientos', label: 'Movimientos', count: movs.length, icon: History },
              { value: 'facturas', label: 'Facturas de compra', count: USE_API ? undefined : s.invoices.length, icon: Receipt },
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
            <FiltersButton open={showFilters} onToggle={() => setShowFilters(!showFilters)} count={activeF.length} />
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
        <ActiveFilterChips items={activeF} onRemove={(key) => setF({ ...f, [key]: undefined })} onClear={() => setF({ from: f.from, to: f.to })} />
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
        {tab === 'uso' &&
          (USE_API ? (
            <InUseFromApi q={q} onReturn={(d) => setRetApi({ disc: d })} />
          ) : (
            <InUseTab rows={discs.filter((d) => d.status === 'en_uso' && byText(d))} onAssign={setAssign} onReturn={(id) => setRet({ id })} />
          ))}
        {tab === 'retirados' && <RetiredTab rows={discs.filter((d) => (d.status === 'retirado' || d.status === 'eliminado') && byText(d))} />}
        {tab === 'facturas' && (USE_API ? <IntakesFromApi f={f} /> : <InvoicesTab f={f} />)}
        {tab === 'movimientos' && (
          <div className="p-0">
            <div className="px-4 py-2 text-xs text-ink-3">
              {movs.length} movimientos · {periodTxt}. Las correcciones conservan el valor anterior y su justificación.
            </div>
            <MovementsTable rows={movs} onCorrect={setCorrect} />
          </div>
        )}
      </div>

      {USE_API ? (
        <IntakeFormApi
          open={!!intake}
          initialRef={intake?.ref}
          onClose={closeIntake}
          onDone={(r) => {
            toast({
              tone: 'ok',
              title: `Ingreso registrado: ${r.total} disco${r.total === 1 ? '' : 's'}`,
              body: `Factura ${r.invoiceNumber} de ${r.supplier}.`,
            })
            closeIntake()
            setTab('disponible')
          }}
        />
      ) : (
        <IntakeModal open={!!intake} initialRef={intake?.ref} onClose={closeIntake} onDone={() => setTab('disponible')} />
      )}
      {USE_API ? (
        <DeliverFormApi
          open={!!deliver}
          initialRef={deliver?.ref}
          onClose={closeDeliver}
          onDone={(r) => {
            toast({ tone: 'ok', title: `Entregado a ${r.recipient}: disco ${r.number}`, body: 'El disco quedó en utilización.' })
            closeDeliver()
          }}
        />
      ) : (
        <DeliverModal open={!!deliver} initialRef={deliver?.ref} onClose={closeDeliver} />
      )}
      {USE_API ? (
        <ReturnFormApi
          open={!!retApi}
          disc={retApi?.disc}
          onClose={() => setRetApi(null)}
          onDone={(r) => {
            toast({ tone: 'ok', title: 'Devolución registrada', body: returnSummary(r) })
            setRetApi(null)
          }}
        />
      ) : (
        <ReturnModal open={!!ret} onClose={() => setRet(null)} discId={ret?.id} />
      )}
      <AssignNumberModal disc={assign} onClose={() => setAssign(null)} />
      <CorrectMovementModal movement={correct} onClose={() => setCorrect(null)} />
    </div>
  )
}
