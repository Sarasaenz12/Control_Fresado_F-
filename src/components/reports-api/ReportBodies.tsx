// ===== El contenido de cada reporte del servidor =====
// Cada uno pide su reporte (con su forma propia) y lo muestra con indicadores, gráfico o tabla.
import type React from 'react'
import { Kpi, Segmented, DataTable } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { QueryState } from '../QueryState'
import { AREA_LABEL } from '../../domain/orderListApi'
import { fdate } from '../../domain/labels'
import { piecesSeries, type Granularity } from '../../domain/homeApi'
import { RETURN_OUTCOME_LABEL } from '../../domain/returnDraft'
import { MOVEMENT_LABEL, countPoints, type DayRange, type ReportParams } from '../../domain/reportsApi'
import { useReportQuery } from '../../services/queries/reports'
import { BarChart3, Boxes, Clock, Disc3, FileText, Layers, Truck } from 'lucide-react'

const KPIS = 'mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4'
const discLabel = (n: string | null) => n ?? 'Sin número'

interface Column<R> {
  key: string
  label: string
  render: (r: R) => React.ReactNode
  align?: 'right'
}

/** Tabla de reporte: en el celular cada fila es una tarjeta con «columna: valor», sacada de las mismas columnas. */
function ReportTable<R>({ rows, rowKey, columns }: { rows: R[]; rowKey: (r: R) => string; columns: Column<R>[] }) {
  return (
    <DataTable
      rows={rows}
      rowKey={rowKey}
      columns={columns}
      mobileCard={(r) => (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
          {columns.map((c) => (
            <div key={c.key} className="contents">
              <dt className="text-ink-3">{c.label}</dt>
              <dd>{c.render(r)}</dd>
            </div>
          ))}
        </dl>
      )}
    />
  )
}

export function ProductionBody({ range, g, setG }: { range: DayRange; g: Granularity; setG: (g: Granularity) => void }) {
  const q = useReportQuery('produccion', range)
  return (
    <QueryState query={q} loadingLabel="Cargando producción…">
      {(c) => (
        <>
          <div className={KPIS}>
            <Kpi label="Piezas válidas" value={c.total} icon={Layers} hint={`${fdate(c.from)} – ${fdate(c.to)}`} />
          </div>
          <ChartCard
            title="Piezas válidas fresadas"
            icon={BarChart3}
            subtitle="Un solo conteo: cada pieza válida una vez"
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
            <SimpleChart data={piecesSeries(c, g)} type="bar" unit="pzs." valueName="Piezas" height={320} />
          </ChartCard>
        </>
      )}
    </QueryState>
  )
}

const GROUPS = {
  area: { title: 'Piezas válidas por área', label: (k: string) => AREA_LABEL[k as keyof typeof AREA_LABEL] ?? k },
  material: { title: 'Piezas válidas por material', label: undefined },
  procedimiento: { title: 'Piezas válidas por procedimiento', label: undefined },
}

/** Una agrupación del consolidado: gráfico de barras y tabla con el porcentaje del total. */
export function GroupBody({ id, range }: { id: 'area' | 'material' | 'procedimiento'; range: DayRange }) {
  const q = useReportQuery(id, range)
  const g = GROUPS[id]
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando reporte…"
      isEmpty={(c) => c.total === 0}
      emptyTitle="Sin piezas válidas en el periodo"
      emptyBody="Prueba con otro periodo."
    >
      {(c) => {
        const counts = id === 'area' ? c.byArea : id === 'material' ? c.byMaterial : c.byProcedure
        const points = countPoints(counts, g.label)
        return (
          <ChartCard title={g.title} icon={BarChart3} subtitle={`${c.total} pieza(s) válidas en el periodo`}>
            <SimpleChart data={points} type="hbar" unit="pzs." valueName="Piezas" height={Math.max(200, points.length * 36)} />
            <ReportTable
              rows={points}
              rowKey={(p) => p.key}
              columns={[
                { key: 'l', label: 'Grupo', render: (p) => <b>{p.label}</b> },
                { key: 'v', label: 'Piezas', align: 'right', render: (p) => p.value },
                { key: 'p', label: '% del total', align: 'right', render: (p) => `${Math.round((p.value / c.total) * 100)}%` },
              ]}
            />
          </ChartCard>
        )
      }}
    </QueryState>
  )
}

export function StockBody({ params }: { params: ReportParams }) {
  const q = useReportQuery('existencias', params)
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando existencias…"
      isEmpty={(r) => !r.items.length}
      emptyTitle="Sin referencias"
      emptyBody="Registra un ingreso en Inventario."
    >
      {(r) => (
        <>
          <div className={KPIS}>
            <Kpi label="Disponibles" value={r.totals.available} icon={Boxes} tone="ok" />
            <Kpi label="En uso" value={r.totals.inUse} icon={Disc3} tone="info" />
            <Kpi label="Retirados" value={r.totals.retired} icon={Disc3} />
            <Kpi label="Con stock bajo" value={r.items.filter((i) => i.lowStock).length} icon={Boxes} tone="warn" />
          </div>
          <div className="card">
            <ReportTable
              rows={r.items}
              rowKey={(i) => i.referenceId}
              columns={[
                { key: 'm', label: 'Material', render: (i) => i.material },
                { key: 'r', label: 'Referencia', render: (i) => <b>{i.name}</b> },
                { key: 'b', label: 'Marca', render: (i) => i.brand },
                {
                  key: 'a',
                  label: 'Disponibles',
                  align: 'right',
                  render: (i) => <span className={i.lowStock ? 'font-semibold text-warn' : ''}>{i.available}</span>,
                },
                { key: 'u', label: 'En uso', align: 'right', render: (i) => i.inUse },
                { key: 't', label: 'Retirados', align: 'right', render: (i) => i.retired },
              ]}
            />
          </div>
        </>
      )}
    </QueryState>
  )
}

export function InUseBody({ params }: { params: ReportParams }) {
  const q = useReportQuery('en-uso', params)
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando discos en uso…"
      isEmpty={(r) => !r.total}
      emptyTitle="Ningún disco en uso"
      emptyBody="Aparecen aquí al entregarlos a fresado."
    >
      {(r) => (
        <div className="card">
          <ReportTable
            rows={r.items}
            rowKey={(i) => `${i.discNumber}-${i.since}`}
            columns={[
              { key: 'n', label: 'Disco', render: (i) => <b>{discLabel(i.discNumber)}</b> },
              { key: 'r', label: 'Referencia', render: (i) => `${i.material} ${i.reference}` },
              { key: 'p', label: 'Lo tiene', render: (i) => i.recipient },
              { key: 's', label: 'Desde', render: (i) => fdate(i.since) },
              { key: 'd', label: 'Días', align: 'right', render: (i) => i.days },
            ]}
          />
        </div>
      )}
    </QueryState>
  )
}

export function MovementsBody({ params }: { params: ReportParams }) {
  const q = useReportQuery('movimientos', params)
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando movimientos…"
      isEmpty={(r) => !r.total}
      emptyTitle="Sin movimientos en el periodo"
      emptyBody="Prueba con otro periodo."
    >
      {(r) => (
        <>
          <div className={KPIS}>
            <Kpi label="Ingresos" value={r.byType.INTAKE} icon={Truck} />
            <Kpi label="Entregas" value={r.byType.DELIVERY} icon={Disc3} tone="info" />
            <Kpi label="Devoluciones" value={r.byType.RETURN} icon={Disc3} />
          </div>
          <div className="card">
            <ReportTable
              rows={r.items}
              rowKey={(i) => `${i.date}-${i.type}-${i.discNumber}-${i.detail}`}
              columns={[
                { key: 'f', label: 'Fecha', render: (i) => fdate(i.date) },
                { key: 't', label: 'Tipo', render: (i) => MOVEMENT_LABEL[i.type] },
                { key: 'n', label: 'Disco', render: (i) => i.discNumber ?? '—' },
                { key: 'r', label: 'Referencia', render: (i) => `${i.material} ${i.reference}` },
                { key: 'q', label: 'Cantidad', align: 'right', render: (i) => i.quantity },
                { key: 'd', label: 'Detalle', render: (i) => i.detail },
              ]}
            />
          </div>
        </>
      )}
    </QueryState>
  )
}

export function UsageBody({ params }: { params: ReportParams }) {
  const q = useReportQuery('tiempos', params)
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando tiempos de uso…"
      isEmpty={(r) => !r.uses}
      emptyTitle="Sin devoluciones en el periodo"
      emptyBody="Cuenta los usos que terminaron en el periodo."
    >
      {(r) => (
        <>
          <div className={KPIS}>
            <Kpi label="Usos terminados" value={r.uses} icon={Disc3} />
            <Kpi label="Promedio de días" value={r.averageDays} icon={Clock} />
            {r.byMaterial.map((m) => (
              <Kpi key={m.material} label={m.material} value={`${m.averageDays} d`} icon={Clock} hint={`${m.uses} uso(s)`} />
            ))}
          </div>
          <div className="card">
            <ReportTable
              rows={r.items}
              rowKey={(i) => `${i.discNumber}-${i.startedOn}`}
              columns={[
                { key: 'n', label: 'Disco', render: (i) => <b>{discLabel(i.discNumber)}</b> },
                { key: 'r', label: 'Referencia', render: (i) => `${i.material} ${i.reference}` },
                { key: 's', label: 'Entregado', render: (i) => fdate(i.startedOn) },
                { key: 'e', label: 'Devuelto', render: (i) => fdate(i.endedOn) },
                { key: 'd', label: 'Días', align: 'right', render: (i) => i.days },
                { key: 'o', label: 'Resultado', render: (i) => RETURN_OUTCOME_LABEL[i.outcome].split(',')[0] },
              ]}
            />
          </div>
        </>
      )}
    </QueryState>
  )
}

export function PurchasesBody({ params }: { params: ReportParams }) {
  const q = useReportQuery('compras', params)
  return (
    <QueryState
      query={q}
      loadingLabel="Cargando compras…"
      isEmpty={(r) => !r.suppliers.length}
      emptyTitle="Sin compras en el periodo"
      emptyBody="Prueba con otro periodo."
    >
      {(r) => (
        <>
          <div className={KPIS}>
            <Kpi label="Facturas" value={r.invoices} icon={FileText} />
            <Kpi label="Discos comprados" value={r.discs} icon={Boxes} />
          </div>
          <div className="space-y-3">
            {r.suppliers.map((s) => (
              <div key={s.supplier} className="card">
                <h3 className="border-b border-line px-4 py-3 font-semibold">
                  {s.supplier}{' '}
                  <span className="text-sm font-normal text-ink-3">
                    · {s.invoices} factura(s) · {s.discs} disco(s)
                  </span>
                </h3>
                <ReportTable
                  rows={s.lines}
                  rowKey={(l) => `${l.material}-${l.reference}`}
                  columns={[
                    { key: 'm', label: 'Material', render: (l) => l.material },
                    { key: 'r', label: 'Referencia', render: (l) => <b>{l.reference}</b> },
                    { key: 'q', label: 'Discos', align: 'right', render: (l) => l.quantity },
                  ]}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </QueryState>
  )
}
