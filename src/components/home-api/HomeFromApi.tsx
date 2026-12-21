// ===== Inicio, desde el servidor =====
// Lo que necesita la atención de Camila hoy: órdenes atrasadas, por verificar, discrepancias, documentos por revisar y
// referencias por reponer (estado de ahora), y las piezas válidas fresadas en el periodo elegido. Edgar no llega aquí:
// su inicio es el tablero de producción (P7).
import type React from 'react'
import { useState } from 'react'
import { AlertTriangle, ArrowRight, CalendarX, CheckCircle2, Clock, FileQuestion, Layers, PackagePlus, RefreshCw, TrendingUp } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Button, Card, Kpi, PageHeader, Segmented, Select } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { errorMessage } from '../QueryState'
import { greeting, restockSummary } from '../../domain/dashboard'
import { fdate, today } from '../../domain/labels'
import { lateOrders } from '../../domain/productionBoardApi'
import { useBoardQuery } from '../../services/queries/production'
import { HOME_PERIODS, discrepancyOrders, homePeriod, piecesSeries, syncSummaryText, type Granularity, type HomePeriodId } from '../../domain/homeApi'
import { useStockQuery } from '../../services/queries/inventory'
import { usePendingDocumentsQuery } from '../../services/queries/orderDocuments'
import { useSyncOrders } from '../../services/queries/orders'
import { useConsolidatedQuery } from '../../services/queries/reports'
import { useDiscrepanciesQuery, useVerificationOverviewQuery } from '../../services/queries/verification'

/** Filas visibles por sección de pendientes; el resto, con «Ver todo». */
const ROWS = 3

export function HomeFromApi({ name }: { name: string }) {
  const { toast } = useApp()
  const [period, setPeriod] = useState<HomePeriodId>('30')
  const [g, setG] = useState<Granularity>('semana')
  const overview = useVerificationOverviewQuery()
  const discrepancies = useDiscrepanciesQuery()
  const docs = usePendingDocumentsQuery()
  const stock = useStockQuery()
  const consolidated = useConsolidatedQuery(homePeriod(period, today()))
  const sync = useSyncOrders()
  const board = useBoardQuery()

  const counts = overview.data?.counts
  const discOrders = discrepancyOrders(discrepancies.data ?? [])
  const late = board.data ? lateOrders(board.data, today()) : []
  const restock = (stock.data ?? []).filter((r) => r.lowStock)
  const rs = restockSummary(restock.length, restock.filter((r) => r.available === 0).length)
  const runSync = () =>
    sync.mutate(undefined, {
      onSuccess: (r) => toast({ tone: 'ok', title: 'Hoja sincronizada', body: syncSummaryText(r) }),
      onError: (e) => toast({ tone: 'bad', title: 'No se pudo sincronizar', body: errorMessage(e) }),
    })

  return (
    <div className="anim-in">
      <PageHeader
        title={`${greeting(new Date().getHours())}, ${name.split(' ')[0]}`}
        subtitle="Lo que necesita tu atención hoy"
        actions={
          <>
            <Select
              aria-label="Periodo"
              value={period}
              onChange={(v) => setPeriod(v as HomePeriodId)}
              options={HOME_PERIODS.map((p) => ({ value: p.id, label: p.label }))}
              className="w-44"
            />
            <Button icon={RefreshCw} loading={sync.isPending} onClick={runSync}>
              Sincronizar
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Por verificar"
          value={counts ? counts.PENDING + counts.PARTIAL : '—'}
          icon={Clock}
          tone="info"
          hint={counts?.PARTIAL ? `${counts.PARTIAL} a medias` : 'Órdenes sin verificar'}
          onClick={() => go('/ordenes')}
        />
        <Kpi
          label="Con discrepancias"
          value={discrepancies.data ? discOrders.length : '—'}
          icon={AlertTriangle}
          tone={discOrders.length ? 'bad' : undefined}
          hint="Órdenes"
          onClick={() => go('/discrepancias')}
        />
        <Kpi label="Piezas válidas" value={consolidated.data?.total ?? '—'} icon={Layers} hint="En el periodo" onClick={() => go('/reportes')} />
        <Kpi
          label="Referencias por reponer"
          value={stock.data ? restock.length : '—'}
          icon={PackagePlus}
          tone={stock.data ? rs.tone : undefined}
          hint={stock.data ? rs.hint : undefined}
          onClick={() => go('/inventario?estado=reponer')}
        />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <Card title="Pendientes" pad={false}>
          <Section title="Atrasadas" count={late.length} href="/produccion">
            {late.slice(0, ROWS).map((o) => (
              <Row
                key={o.orderId}
                href={`/ordenes/${o.orderId}`}
                icon={CalendarX}
                tone="bg-bad/10 text-bad"
                title={`${o.orderNumber} · ${o.client}`}
                sub={`Compromiso ${fdate(o.dueDate)} · ${o.procedures} procedimiento(s) sin entregar`}
              />
            ))}
          </Section>
          <Section title="Discrepancias" count={discOrders.length} href="/discrepancias">
            {discOrders.slice(0, ROWS).map((d) => (
              <Row
                key={d.orderId}
                href={`/ordenes/${d.orderId}`}
                icon={AlertTriangle}
                tone="bg-bad/10 text-bad"
                title={`${d.orderNumber} · ${d.client}`}
                sub={d.detail}
              />
            ))}
          </Section>
          <Section title="Documentos por revisar" count={docs.data?.length ?? 0} href="/ordenes/revision">
            <Row
              href="/ordenes/revision"
              icon={FileQuestion}
              tone="bg-warn/10 text-warn"
              title={`${docs.data?.length} documento(s) sin asociar`}
              sub="Asígnales su orden"
            />
          </Section>
          <Section title="Por verificar" count={overview.data?.toVerify.length ?? 0} href="/ordenes">
            {overview.data?.toVerify.slice(0, ROWS).map((o) => (
              <Row
                key={o.orderId}
                href={`/ordenes/${o.orderId}`}
                icon={Clock}
                tone="bg-info/10 text-info"
                title={`${o.orderNumber} · ${o.client}`}
                sub={`${o.valid} de ${o.requested} pieza(s) válidas`}
              />
            ))}
          </Section>
          <Section title="Por reponer" count={restock.length} href="/inventario?estado=reponer">
            {restock.slice(0, ROWS).map((r) => (
              <Row
                key={r.referenceId}
                href="/inventario?estado=reponer"
                icon={PackagePlus}
                tone="bg-warn/10 text-warn"
                title={`${r.material} ${r.name}`}
                sub={r.available ? `${r.available} disponible(s)` : 'Agotada'}
              />
            ))}
          </Section>
          {overview.data &&
            discrepancies.data &&
            docs.data &&
            stock.data &&
            board.data &&
            !late.length &&
            !discOrders.length &&
            !docs.data.length &&
            !overview.data.toVerify.length &&
            !restock.length && (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-ink-2">
                <CheckCircle2 className="h-4 w-4 text-ok" />
                Nada pendiente por ahora.
              </p>
            )}
        </Card>
        <ChartCard
          className="xl:order-first xl:col-span-2"
          title="Piezas válidas fresadas"
          icon={TrendingUp}
          subtitle="Por periodo (un solo conteo)"
          action={
            <Segmented
              size="sm"
              value={g}
              onChange={setG}
              options={[
                { value: 'dia', label: 'Día' },
                { value: 'semana', label: 'Semana' },
                { value: 'mes', label: 'Mes' },
              ]}
            />
          }
        >
          <SimpleChart data={consolidated.data ? piecesSeries(consolidated.data, g) : []} type="area" unit="pzs." valueName="Piezas" height={300} />
        </ChartCard>
      </div>
    </div>
  )
}

/** Una sección de pendientes: solo aparece si tiene algo. */
function Section({ title, count, href, children }: { title: string; count: number; href: string; children: React.ReactNode }) {
  if (!count) return null
  return (
    <section className="border-b border-line py-2 last:border-0">
      <div className="flex items-center justify-between px-5 py-1">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-3">
          {title} · {count}
        </h3>
        {count > ROWS && (
          <a href={`#${href}`} className="text-xs font-medium text-brand hover:underline">
            Ver todo
          </a>
        )}
      </div>
      {children}
    </section>
  )
}

function Row({ href, icon: Icon, tone, title, sub }: { href: string; icon: React.ElementType; tone: string; title: string; sub: string }) {
  return (
    <a href={`#${href}`} className="flex items-center gap-3 px-5 py-2.5 transition hover:bg-canvas">
      <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ' + tone}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-ink-3">{sub}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-ink-3" />
    </a>
  )
}
