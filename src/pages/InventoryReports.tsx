// ===== Reportes de inventario y ciclo de utilización + informe mensual de producción =====
import { ReportStats } from '../components/ReportStats'
import React, { useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Boxes,
  ArrowDownUp,
  Timer,
  CalendarDays,
  FileSpreadsheet,
  Info,
  Disc3,
  Archive,
  PackageX,
  Building2,
  Trophy,
  Hourglass,
  TriangleAlert,
  PackagePlus,
  CalendarRange,
  Layers,
} from 'lucide-react'
import type { Filters, Granularity } from '../models/types'
import { useApp } from '../store/store'
import { Alert, Badge, Button, Card, DataTable, Kpi, Segmented, Select } from '../components/ui'
import { ChartCard, MultiBar, SimpleChart } from '../components/charts'
import { aggregate, aggregateSeries, total } from '../domain/analytics'
import { STOCK_LABEL, daysBetween, discUsage, referenceFull, stockLevels } from '../domain/inventory'
import { StockBadge } from '../components/inventory'
import { go } from '../store/store'
import { fdate, today } from '../domain/labels'
import { exportFilteredXlsx } from '../services/exporter'
import { nm } from '../components/domain'

const xlsDone = (toast: ReturnType<typeof useApp>['toast'], _n?: number) =>
  toast({ tone: 'ok', title: 'Excel generado', body: 'Existencias por referencia, discos entregados y resumen del reporte.' })
/** Existencias por referencia que respetan los filtros de características. */
const levelsFor = (s: ReturnType<typeof useApp>['s'], f: Filters) =>
  stockLevels(s).filter(
    ({ r }) =>
      (!f.reference || r.id === f.reference) &&
      (!f.material || r.material === f.material) &&
      (!f.brand || r.brand === f.brand) &&
      (!f.dtype || r.type === f.dtype) &&
      (!f.color || r.color === f.color) &&
      (!f.thickness || r.thickness === f.thickness),
  )

/** Tabla de existencias por referencia con mínimo y estado. */
function LevelsTable({ rows, empty }: { rows: ReturnType<typeof stockLevels>; empty: string }) {
  const { s } = useApp()
  const c = s.catalogs
  return (
    <DataTable
      rows={rows}
      rowKey={(x) => x.r.id}
      pageSize={12}
      empty={empty}
      columns={[
        {
          key: 'r',
          label: 'Referencia',
          render: ({ r }) => (
            <span>
              <b>{r.name}</b>
              <span className="block text-xs text-ink-3">
                {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
              </span>
            </span>
          ),
        },
        { key: 'm', label: 'Material', render: ({ r }) => nm(c.materials, r.material) },
        { key: 'q', label: 'Disponibles', align: 'right', render: ({ qty }) => <b>{qty}</b> },
        { key: 'n', label: 'Mínimo', align: 'right', render: ({ min }) => min },
        { key: 's', label: 'Estado', render: ({ qty, min }) => <StockBadge qty={qty} min={min} /> },
        {
          key: 'a',
          label: '',
          render: ({ r, state }) =>
            state !== 'disponible' ? (
              <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => go('/inventario?ingreso=' + r.id)}>
                Registrar ingreso
              </Button>
            ) : null,
        },
      ]}
      mobileCard={({ r, qty, min }) => (
        <div className="flex items-center justify-between gap-2">
          <span>
            <b>{r.name}</b>
            <span className="block text-xs text-ink-3">
              {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)} · {nm(c.materials, r.material)}
            </span>
          </span>
          <span className="text-right text-sm">
            <b>{qty}</b> / mín. {min}
            <span className="block">
              <StockBadge qty={qty} min={min} />
            </span>
          </span>
        </div>
      )}
    />
  )
}

// ---------- Existencias ----------
export function StockReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const byRef = aggregate(s, 'stock', 'referencia', f)
  const byMat = aggregate(s, 'stock', 'material', f)
  const bt = aggregateSeries(s, 'stock', 'marca', 'tipo', f)
  const levels = levelsFor(s, f)
  const low = levels.filter((x) => x.state === 'bajo').length,
    out = levels.filter((x) => x.state === 'agotado').length
  return (
    <>
      <ReportStats cols={4}>
        <Kpi label="Discos disponibles" value={total(s, 'stock', f)} icon={Boxes} tone="ok" />
        <Kpi label="Referencias activas" value={levels.length} icon={Disc3} />
        <Kpi label="Referencias con stock bajo" value={low} icon={TriangleAlert} tone={low ? 'warn' : undefined} />
        <Kpi label="Referencias agotadas" value={out} icon={PackageX} tone={out ? 'bad' : undefined} />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'existencias',
                [
                  { title: 'Por referencia', data: byRef, valueName: 'Discos' },
                  { title: 'Por material', data: byMat, valueName: 'Discos' },
                ],
                [{ title: 'Marca y tipo', rows: bt.data }],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Existencias por referencia" icon={Boxes} exportName="existencias_referencia">
          <SimpleChart data={byRef} type="hbar" unit="discos" valueName="Disponibles" height={Math.max(220, byRef.length * 34)} />
        </ChartCard>
        <ChartCard title="Existencias por material" icon={Archive} exportName="existencias_material">
          <SimpleChart data={byMat} type="donut" unit="discos" />
        </ChartCard>
        <ChartCard title="Existencias por marca y tipo" icon={Disc3} exportName="existencias_marca_tipo" className="xl:col-span-2">
          <MultiBar data={bt.data} keys={bt.keys} stacked unit="discos" />
        </ChartCard>
      </div>
      <Card title="Existencias por referencia" icon={Boxes} pad={false} subtitle="Una fila por referencia con su stock mínimo y estado">
        <LevelsTable rows={levels} empty="Sin referencias con estos filtros." />
      </Card>
    </>
  )
}

// ---------- Stock bajo y agotadas ----------
export function RestockReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const levels = levelsFor(s, f)
  const low = levels.filter((x) => x.state === 'bajo'),
    out = levels.filter((x) => x.state === 'agotado')
  const chart = [...out, ...low].map((x) => ({ label: x.r.name + ' · ' + nm(s.catalogs.brands, x.r.brand), Disponibles: x.qty, 'Stock mínimo': x.min }))
  const rows = [...out, ...low].map((x) => ({
    label: referenceFull(s, x.r.id),
    Material: nm(s.catalogs.materials, x.r.material),
    Disponibles: x.qty,
    'Stock mínimo': x.min,
    Estado: STOCK_LABEL[x.state],
  }))
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Referencias con stock bajo" value={low.length} icon={TriangleAlert} tone={low.length ? 'warn' : undefined} />
        <Kpi label="Referencias agotadas" value={out.length} icon={PackageX} tone={out.length ? 'bad' : undefined} />
        <Kpi label="Mínimo general" value={s.settings.inventory.minStock} icon={Layers} hint="Personalizable por referencia en Configuración" />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() => xlsDone(toast, exportFilteredXlsx(s, f, 'reposicion', undefined, [{ title: 'Necesitan reposición', rows }], true))}
        >
          Excel
        </Button>
      </div>
      {!rows.length ? (
        <Alert tone="ok" title="Ninguna referencia necesita reposición">
          Todas las referencias activas superan su stock mínimo.
        </Alert>
      ) : (
        <ChartCard title="Disponibles frente al stock mínimo" icon={TriangleAlert} exportName="reposicion">
          <MultiBar data={chart} keys={['Disponibles', 'Stock mínimo']} unit="discos" />
        </ChartCard>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Referencias agotadas" icon={PackageX} pad={false}>
          <LevelsTable rows={out} empty="No hay referencias agotadas." />
        </Card>
        <Card title="Referencias con stock bajo" icon={TriangleAlert} pad={false}>
          <LevelsTable rows={low} empty="No hay referencias con stock bajo." />
        </Card>
      </div>
    </>
  )
}

// ---------- Consumo mensual por referencia ----------
export function ConsumptionReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const series = aggregateSeries(s, 'outputs', 'fecha', 'referencia', f, 'mes')
  const pts = aggregate(s, 'outputs', 'fecha', f, 'mes')
  const months = pts.map((p) => p.key)
  // Tabla: una fila por referencia, una columna por mes
  const table = useMemo(() => {
    const refs = new Map<string, Record<string, number>>()
    s.movements
      .filter((m) => m.type === 'entrega' && (!f.from || m.date >= f.from) && (!f.to || m.date <= f.to) && m.reference)
      .forEach((m) => {
        const r = s.catalogs.references.find((x) => x.id === m.reference)
        if (
          !r ||
          (f.material && r.material !== f.material) ||
          (f.brand && r.brand !== f.brand) ||
          (f.reference && r.id !== f.reference) ||
          (f.dtype && r.type !== f.dtype) ||
          (f.color && r.color !== f.color) ||
          (f.thickness && r.thickness !== f.thickness) ||
          (f.area && m.area !== f.area)
        )
          return
        const row = refs.get(r.id) ?? {}
        row[m.date.slice(0, 7)] = (row[m.date.slice(0, 7)] ?? 0) + m.qty
        refs.set(r.id, row)
      })
    return [...refs.entries()]
      .map(([id, row]) => {
        const t = Object.values(row).reduce((a, b) => a + b, 0)
        return { id, row, total: t, avg: Math.round((t / Math.max(months.length, 1)) * 10) / 10 }
      })
      .sort((a, b) => b.total - a.total)
  }, [s, f, months.length])
  const label = (k: string) => pts.find((p) => p.key === k)?.label ?? k
  const xlsRows = table.map((x) => ({
    label: referenceFull(s, x.id),
    ...Object.fromEntries(months.map((m) => [label(m), x.row[m] ?? 0])),
    Total: x.total,
    'Promedio mensual': x.avg,
  }))
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Discos entregados en el periodo" value={total(s, 'outputs', f)} icon={ArrowDownUp} tone="brand" />
        <Kpi label="Referencias consumidas" value={table.length} icon={Disc3} />
        <Kpi
          label="Mayor consumo"
          value={<span className="text-base">{table[0] ? `${referenceFull(s, table[0].id)} (${table[0].total})` : '—'}</span>}
          icon={Trophy}
        />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'consumo_mensual',
                undefined,
                [
                  { title: 'Consumo mensual por referencia', rows: xlsRows },
                  { title: 'Serie por mes', rows: series.data },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <ChartCard title="Consumo mensual por referencia" icon={CalendarRange} subtitle="Discos entregados a fresado por mes" exportName="consumo_mensual">
        <MultiBar data={series.data} keys={series.keys} stacked unit="discos" />
      </ChartCard>
      <Card title="Detalle por referencia y mes" icon={CalendarRange} pad={false}>
        {!table.length ? (
          <p className="p-4 text-sm text-ink-3">Sin entregas en el periodo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="px-4 py-2">Referencia</th>
                  {months.map((m) => (
                    <th key={m} className="px-3 py-2 text-right">
                      {label(m)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-4 py-2 text-right">Promedio mensual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {table.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2 font-medium">{referenceFull(s, x.id)}</td>
                    {months.map((m) => (
                      <td key={m} className="px-3 py-2 text-right tabular-nums">
                        {x.row[m] ?? '—'}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-bold">{x.total}</td>
                    <td className="px-4 py-2 text-right">{x.avg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}

// ---------- Ingresos y salidas ----------
export function FlowReport({ f, g, setG }: { f: Filters; g: Granularity; setG: (g: Granularity) => void }) {
  const { s, toast } = useApp()
  const ins = aggregate(s, 'intakes', 'fecha', f, g),
    outs = aggregate(s, 'outputs', 'fecha', f, g)
  const keys = [...new Set([...ins.map((p) => p.key), ...outs.map((p) => p.key)])].sort((a, b) => a.localeCompare(b))
  const rows = keys.map((k) => ({
    label: (ins.find((p) => p.key === k) ?? outs.find((p) => p.key === k))!.label,
    Ingresos: ins.find((p) => p.key === k)?.value ?? 0,
    Salidas: outs.find((p) => p.key === k)?.value ?? 0,
  }))
  const top = aggregate(s, 'outputs', 'referencia', f).slice(0, 8)
  const byMat = aggregateSeries(s, 'outputs', 'fecha', 'material', f, g)
  return (
    <>
      <ReportStats cols={3}>
        <Kpi label="Ingresos en el periodo" value={total(s, 'intakes', f)} icon={ArrowDownUp} tone="ok" />
        <Kpi label="Salidas en el periodo" value={total(s, 'outputs', f)} icon={ArrowDownUp} tone="brand" />
        <Kpi label="Referencia más entregada" value={<span className="text-base">{top[0]?.label ?? '—'}</span>} icon={Trophy} />
      </ReportStats>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          value={g}
          onChange={setG}
          size="sm"
          options={[
            { value: 'dia', label: 'Día' },
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mes' },
            { value: 'anio', label: 'Año' },
          ]}
        />
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'ingresos_salidas',
                [{ title: 'Top referencias', data: top, valueName: 'Salidas' }],
                [
                  { title: 'Ingresos y salidas', rows },
                  { title: 'Salidas por material', rows: byMat.data },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <ChartCard title="Ingresos y salidas por periodo" icon={ArrowDownUp} exportName="ingresos_salidas">
        <MultiBar data={rows} keys={['Ingresos', 'Salidas']} unit="discos" />
      </ChartCard>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Salidas por material" icon={Disc3} exportName="salidas_material">
          <MultiBar data={byMat.data} keys={byMat.keys} stacked unit="discos" />
        </ChartCard>
        <ChartCard title="Referencias con mayor número de salidas" icon={Trophy} exportName="top_referencias">
          <SimpleChart data={top} type="hbar" unit="discos" valueName="Salidas" />
        </ChartCard>
      </div>
    </>
  )
}

// ---------- Ciclo de utilización ----------
export function CycleReport({ f }: { f: Filters }) {
  const { s, toast } = useApp()
  const retired = aggregate(s, 'retired', 'fecha', f, 'mes')
  const avgByRef = aggregate(s, 'usage_days', 'referencia', f)
  const avgByMat = aggregate(s, 'usage_days', 'material', f)
  const avg = total(s, 'usage_days', f)
  const area = aggregate(s, 'outputs', 'area', f)
  const perDisc = useMemo(
    () =>
      s.discs
        .filter((d) => d.status !== 'disponible')
        .map((d) => {
          const u = discUsage(s, d.id)
          const inRange = (date: string) => (!f.from || date >= f.from) && (!f.to || date <= f.to)
          const units =
            u.recs.filter((r) => inRange((r.milledAt ?? r.registeredAt).slice(0, 10))).reduce((a, r) => a + r.qty, 0) +
            u.reps.filter((r) => inRange(r.date.slice(0, 10))).reduce((a, r) => a + r.qty, 0)
          return {
            d,
            units,
            reps: u.reps.filter((r) => inRange(r.date.slice(0, 10))).length,
            days: daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? today() : undefined)),
          }
        })
        .filter(
          (x) =>
            (!f.material || x.d.material === f.material) &&
            (!f.brand || x.d.brand === f.brand) &&
            (!f.reference || x.d.reference === f.reference) &&
            (!f.area || x.d.area === f.area) &&
            (x.units > 0 || x.reps > 0),
        )
        .sort((a, b) => b.units - a.units),
    [s, f],
  )
  return (
    <>
      <ReportStats cols={5}>
        <Kpi label="Discos retirados en el periodo" value={total(s, 'retired', f)} icon={Archive} />
        <Kpi
          label="Unidades fresadas por disco"
          value={perDisc.length ? Math.round((perDisc.reduce((a, x) => a + x.units, 0) / perDisc.length) * 10) / 10 : '—'}
          icon={Layers}
          hint="Promedio en el periodo"
        />
        <Kpi label="Duración promedio de utilización" value={avg ? `${avg} días` : '—'} icon={Hourglass} hint="Solo discos con entrega y fecha final" />
        <Kpi label="Discos con trabajos" value={perDisc.length} icon={Disc3} />
        <Kpi
          label="Entregas por área"
          value={<span className="text-base">{area.map((p) => `${p.label} ${p.value}`).join(' · ') || '—'}</span>}
          icon={Building2}
        />
      </ReportStats>
      <div className="flex justify-end">
        <Button
          size="sm"
          icon={FileSpreadsheet}
          onClick={() =>
            xlsDone(
              toast,
              exportFilteredXlsx(
                s,
                f,
                'ciclo_discos',
                [
                  { title: 'Retirados por mes', data: retired, valueName: 'Discos' },
                  { title: 'Duración por referencia', data: avgByRef, valueName: 'Días promedio' },
                ],
                [
                  {
                    title: 'Unidades por disco',
                    rows: perDisc.map((x) => ({
                      label: x.d.number ?? 'Sin número',
                      Referencia: x.d.reference ? referenceFull(s, x.d.reference) : '',
                      Unidades: x.units,
                      Reprocesos: x.reps,
                      Días: x.days ?? '',
                    })),
                  },
                ],
                true,
              ),
            )
          }
        >
          Excel
        </Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Discos retirados por mes" icon={Archive} exportName="retirados_mes">
          <SimpleChart data={retired} type="bar" unit="discos" valueName="Retirados" />
        </ChartCard>
        <ChartCard title="Duración promedio por referencia" icon={Timer} exportName="duracion_referencia">
          <SimpleChart data={avgByRef} type="hbar" unit="días" valueName="Días promedio" />
        </ChartCard>
        <ChartCard title="Duración promedio por material" icon={Timer} exportName="duracion_material">
          <SimpleChart data={avgByMat} type="bar" unit="días" valueName="Días promedio" />
        </ChartCard>
        <ChartCard title="Discos entregados: clínica y laboratorio" icon={Building2} exportName="clinica_laboratorio">
          <SimpleChart data={area} type="donut" unit="discos" />
        </ChartCard>
      </div>
      <Card
        title="Unidades fresadas y reprocesos por disco"
        icon={Disc3}
        pad={false}
        subtitle="Producción registrada en el periodo. No se estima desgaste ni capacidad restante."
      >
        <DataTable
          rows={perDisc}
          rowKey={(x) => x.d.id}
          pageSize={10}
          empty="Sin trabajos en el periodo."
          columns={[
            {
              key: 'n',
              label: 'Disco',
              render: (x) => (
                <a href={'#/discos/' + x.d.id} className="font-semibold text-accent-600 hover:underline">
                  {x.d.number ?? 'Sin número'}
                </a>
              ),
            },
            {
              key: 'r',
              label: 'Referencia',
              render: (x) =>
                x.d.reference ? referenceFull(s, x.d.reference) : `${nm(s.catalogs.materials, x.d.material)} · ${nm(s.catalogs.brands, x.d.brand)}`,
            },
            { key: 'a', label: 'Área', render: (x) => nm(s.catalogs.areas, x.d.area) },
            { key: 'u', label: 'Unidades', align: 'right', render: (x) => <b>{x.units}</b> },
            { key: 'p', label: 'Reprocesos', align: 'right', render: (x) => (x.reps ? <Badge tone="warn">{x.reps}</Badge> : '0') },
            { key: 'd', label: 'Días de uso', align: 'right', render: (x) => x.days ?? '—' },
          ]}
          mobileCard={(x) => (
            <div className="flex items-center justify-between">
              <span>
                <b>{x.d.number ?? 'Sin número'}</b>
                <span className="block text-xs text-ink-3">{x.d.reference ? referenceFull(s, x.d.reference) : ''}</span>
              </span>
              <span className="text-right text-sm">
                <b>{x.units} u.</b>
                <span className="block text-xs text-ink-3">
                  {x.reps} reprocesos · {x.days ?? '—'} días
                </span>
              </span>
            </div>
          )}
        />
      </Card>
    </>
  )
}

// ---------- Informe mensual de producción ----------
const UNIT_LABEL = {
  physical: 'Unidades fresadas físicamente (incluye reprocesos)',
  valid: 'Unidades válidas (sin reprocesos)',
  records: 'Cantidad de registros de fresado',
} as const
export function MonthlyReport() {
  const { s, act, toast } = useApp()
  const months = useMemo(
    () => [...new Set([today().slice(0, 7), ...s.records.map((r) => (r.milledAt ?? r.registeredAt).slice(0, 7))])].sort((a, b) => b.localeCompare(a)),
    [s],
  )
  const [m, setM] = useState(months[0])
  const unit = s.settings.monthlyReport.millingUnit
  const [pick, setPick] = useState<'physical' | 'valid' | 'records'>('physical')
  const [y, mo] = m.split('-').map(Number)
  const nDays = new Date(y, mo, 0).getDate()
  const rows = Array.from({ length: nDays }, (_, i) => {
    const day = `${m}-${String(i + 1).padStart(2, '0')}`
    const recs = s.records.filter((r) => !r.voided && r.milledAt?.slice(0, 10) === day)
    const reps = s.reprocesses.filter((r) => !r.voided && r.date.slice(0, 10) === day)
    const value =
      unit === 'physical'
        ? recs.reduce((a, r) => a + r.qty, 0) + reps.reduce((a, r) => a + r.qty, 0)
        : unit === 'valid'
          ? recs.reduce((a, r) => a + r.qty, 0)
          : unit === 'records'
            ? recs.length
            : null
    return { day, fresado: value }
  })
  const sinFecha = s.records.filter((r) => !r.voided && !r.milledAt && r.registeredAt.slice(0, 7) === m).length
  const totalF = rows.reduce((a, r) => a + (r.fresado ?? 0), 0)
  const monthName = new Date(y, mo - 1, 15).toLocaleDateString('es', { month: 'long', year: 'numeric' })
  const exportXls = () => {
    const wb = XLSX.utils.book_new()
    const data = rows.map((r) => ({
      Fecha: fdate(r.day),
      Fresado: unit ? r.fresado : 'Pendiente de confirmar unidad',
      Diseño: 'Pendiente de definición',
      Clínica: 'Pendiente de definición',
    }))
    data.push({
      Fecha: 'Total',
      Fresado: unit ? totalF : 'Pendiente de confirmar unidad',
      Diseño: 'Pendiente de definición',
      Clínica: 'Pendiente de definición',
    } as any)
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Informe mensual')
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        { Nota: unit ? `Fresado = ${UNIT_LABEL[unit]} según la fecha real de fresado.` : 'La unidad de conteo de Fresado no se ha confirmado.' },
        { Nota: 'Diseño y Clínica: cálculo pendiente de definición con el laboratorio. No se muestran valores ficticios.' },
        { Nota: `${sinFecha} registros del mes sin fecha de fresado no se incluyen.` },
      ]),
      'Notas',
    )
    XLSX.writeFile(wb, `informe_mensual_${m}.xlsx`)
    toast({ tone: 'ok', title: 'Informe mensual exportado' })
  }
  return (
    <>
      <Card
        title="Informe mensual de producción"
        icon={CalendarDays}
        subtitle="Una fila por cada día del mes"
        action={
          <div className="flex gap-2">
            <Select
              value={m}
              onChange={setM}
              options={months.map((x) => ({
                value: x,
                label: new Date(+x.slice(0, 4), +x.slice(5, 7) - 1, 15).toLocaleDateString('es', { month: 'long', year: 'numeric' }),
              }))}
              className="w-44"
            />
            <Button size="sm" icon={FileSpreadsheet} onClick={exportXls}>
              Excel
            </Button>
          </div>
        }
      >
        {!unit ? (
          <Alert tone="warn" title="Confirma la unidad de conteo de «Fresado»">
            <p className="mb-2">Antes de calcular la columna Fresado hay que confirmar qué se cuenta. Mientras tanto, la columna se muestra como pendiente.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={pick}
                onChange={(v) => setPick(v as typeof pick)}
                options={Object.entries(UNIT_LABEL).map(([value, label]) => ({ value, label }))}
                className="sm:w-96"
              />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  act.updateSettings({ monthlyReport: { millingUnit: pick } })
                  toast({ tone: 'ok', title: 'Unidad de conteo confirmada', body: UNIT_LABEL[pick] })
                }}
              >
                Confirmar unidad
              </Button>
            </div>
          </Alert>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Info className="h-4 w-4 text-brand" />
            Fresado = <b>{UNIT_LABEL[unit]}</b>, por fecha real de fresado.
            <button className="text-xs font-semibold text-accent-600 hover:underline" onClick={() => act.updateSettings({ monthlyReport: {} })}>
              Cambiar
            </button>
          </div>
        )}
        <p className="mt-2 text-xs text-ink-3">
          Diseño y Clínica: <b>pendiente de definición</b>. Se mostrarán cuando se acuerde cómo calcularlas; no se generan valores ficticios.
          {sinFecha ? ` · ${sinFecha} registros de ${monthName} sin fecha de fresado no se incluyen.` : ''}
        </p>
      </Card>
      <div className="card overflow-hidden">
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-line text-left text-xs text-ink-3">
                <th className="px-4 py-2">Fecha</th>
                <th className="px-4 text-right">Fresado</th>
                <th className="px-4 text-right">Diseño</th>
                <th className="px-4 text-right">Clínica</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const wd = new Date(r.day + 'T12:00:00').getDay()
                return (
                  <tr key={r.day} className={wd === 0 ? 'bg-canvas/70 text-ink-3' : 'border-t border-line'}>
                    <td className="px-4 py-1.5">
                      {fdate(r.day)} <span className="text-xs text-ink-3">{new Date(r.day + 'T12:00:00').toLocaleDateString('es', { weekday: 'short' })}</span>
                    </td>
                    <td className="px-4 text-right tabular-nums">{unit ? <b>{r.fresado || '—'}</b> : <span className="text-xs text-ink-3">Pendiente</span>}</td>
                    <td className="px-4 text-right text-xs text-ink-3">Pendiente de definición</td>
                    <td className="px-4 text-right text-xs text-ink-3">Pendiente de definición</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="sticky bottom-0 bg-surface">
              <tr className="border-t-2 border-line font-semibold">
                <td className="px-4 py-2">Total {monthName}</td>
                <td className="px-4 text-right">{unit ? totalF : '—'}</td>
                <td className="px-4 text-right text-xs text-ink-3">—</td>
                <td className="px-4 text-right text-xs text-ink-3">—</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  )
}
