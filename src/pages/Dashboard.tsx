import React, { useMemo, useState } from 'react'
import { Clock, CheckCircle2, AlertTriangle, FileQuestion, Layers, RefreshCw, TrendingUp, ArrowRight, Plus, PackagePlus, ListTodo } from 'lucide-react'
import type { AppState, Filters, Granularity, Order } from '../models/types'
import { go, useApp } from '../store/store'
import { Button, Card, Empty, Kpi, PageHeader, Segmented, Select } from '../components/ui'
import { PRESETS } from '../components/FilterBar'
import { ChartCard, SimpleChart } from '../components/charts'
import { VerifBadge, patientName, clientName, procName, clientOf, nm } from '../components/domain'
import { aggregate, total } from '../domain/analytics'
import { orderStatus, orderProgress } from '../domain/rules'
import { fdate, fdatetime, relTime, DISC_TYPE_LABEL } from '../domain/labels'
import { StockBadge } from '../components/inventory'
import { restockList } from '../domain/inventory'

export function ordersMatching(s: AppState, f: Filters): Order[] {
  return s.orders.filter((o) => {
    const d = o.createdAt.slice(0, 10)
    if (f.from && d < f.from) return false
    if (f.to && d > f.to) return false
    if (f.area && clientOf(s, o.client)?.area !== f.area) return false
    if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
    if (f.material && !o.lines.some((l) => l.material === f.material)) return false
    return true
  })
}

export const stripEmpty = (f: Filters): Filters => Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Filters

/** Inicio: solo lo que hay que atender hoy. El análisis detallado está en Reportes. */
export function Dashboard() {
  const { s, act, syncing } = useApp()
  const [period, setPeriod] = useState('30')
  const [g, setG] = useState<Granularity>('semana')
  const hour = new Date().getHours()
  const f: Filters = useMemo(() => {
    const from = PRESETS.find((p) => p.id === period)?.from()
    return from ? { from } : {}
  }, [period])

  const k = useMemo(() => {
    const orders = ordersMatching(s, f)
    const st = orders.map((o) => ({ o, st: orderStatus(s, o) }))
    return {
      pending: st
        .filter((x) => x.st === 'pendiente' || x.st === 'parcial')
        .map((x) => x.o)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      pendiente: st.filter((x) => x.st === 'pendiente').length,
      parcial: st.filter((x) => x.st === 'parcial').length,
      discrepancias: st.filter((x) => x.st === 'discrepancias').length,
      physical: total(s, 'physical', f),
    }
  }, [s, f])
  const restock = restockList(s)
  const out = restock.filter((x) => x.state === 'agotado').length

  return (
    <div className="anim-in">
      <PageHeader
        title={
          <>
            {hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'}, {s.settings.profile.name.split(' ')[0]}
          </>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            Lo que necesita tu atención hoy{' '}
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs text-ink-2 shadow-card">
              <RefreshCw className="h-3 w-3" />
              Sincronizado {relTime(s.lastSync)} · {fdatetime(s.lastSync)}
            </span>
          </span>
        }
        actions={
          <>
            <Select aria-label="Periodo" value={period} onChange={setPeriod} options={PRESETS.map((p) => ({ value: p.id, label: p.label }))} className="w-44" />
            <Button icon={RefreshCw} loading={syncing} onClick={() => act.runSync(true)}>
              Sincronizar
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => go('/ordenes?nueva=1')}>
              Nueva orden
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Pendientes de verificar"
          value={k.pendiente}
          icon={Clock}
          tone="info"
          hint={k.parcial ? `+ ${k.parcial} parcialmente completas` : 'En el periodo'}
          onClick={() => go('/ordenes?estado=pendiente')}
        />
        <Kpi
          label="Con discrepancias"
          value={k.discrepancias}
          icon={AlertTriangle}
          tone={k.discrepancias ? 'bad' : undefined}
          hint="Órdenes del periodo"
          onClick={() => go('/ordenes?estado=discrepancias')}
        />
        <Kpi label="Unidades fresadas" value={k.physical} icon={Layers} hint="Físicas, incluye reprocesos" onClick={() => go('/reportes')} />
        <Kpi
          label="Referencias por reponer"
          value={restock.length}
          icon={PackagePlus}
          tone={out ? 'bad' : restock.length ? 'warn' : 'ok'}
          hint={restock.length ? `${out} agotada(s) · ${restock.length - out} con stock bajo` : 'Existencias suficientes'}
          onClick={() => go('/inventario?estado=reponer')}
        />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <Pending s={s} orders={k.pending} restock={restock} />
        <ChartCard
          className="xl:col-span-2 xl:order-first"
          title="Evolución de fresados"
          icon={TrendingUp}
          subtitle="Unidades físicas por periodo"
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
          <SimpleChart data={aggregate(s, 'physical', 'fecha', f, g)} type="area" unit="u." valueName="Unidades" height={300} />
        </ChartCard>
      </div>
    </div>
  )
}

type Section = { key: string; title: string; count: number; more: string; rows: React.ReactNode[] }
const MAX_ROWS = 6

/** Una sola lista de pendientes ordenada por urgencia: discrepancias, documentos, órdenes y reposición. */
function Pending({ s, orders, restock }: { s: AppState; orders: Order[]; restock: ReturnType<typeof restockList> }) {
  const disc = s.discrepancies.filter((d) => d.status === 'abierta').sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
  const review = s.reviewDocs.filter((d) => d.status === 'pendiente').length
  const row = (key: string, href: string, icon: React.ReactNode, title: React.ReactNode, sub: React.ReactNode, right?: React.ReactNode) => (
    <div key={key} className="flex items-center gap-3 px-5 py-2.5 transition hover:bg-canvas">
      <a href={href} className="flex min-w-0 flex-1 items-center gap-3">
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="block truncate text-xs text-ink-3">{sub}</span>
        </span>
      </a>
      {right ?? <ArrowRight className="h-4 w-4 shrink-0 text-ink-3" />}
    </div>
  )
  const dot = (cls: string, I: React.ElementType) => (
    <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ' + cls}>
      <I className="h-4 w-4" />
    </span>
  )

  const all: Section[] = [
    {
      key: 'disc',
      title: 'Discrepancias abiertas',
      count: disc.length,
      more: '#/discrepancias',
      rows: disc.map((d) => {
        const l = s.orders.find((x) => x.id === d.orderId)?.lines.find((x) => x.id === d.lineId)
        return row(
          d.id,
          `#/discrepancias?id=${d.id}`,
          dot('bg-bad-bg text-bad', AlertTriangle),
          `Orden ${d.orderId} · ${l ? procName(s, l.procedure) : ''}`,
          `${DISC_TYPE_LABEL[d.type]} · ${d.milled}/${d.authorized}`,
        )
      }),
    },
    {
      key: 'docs',
      title: 'Revisión documental',
      count: review,
      more: '#/ordenes/revision',
      rows: review
        ? [
            row(
              'docs',
              '#/ordenes/revision',
              dot('bg-warn-bg text-warn', FileQuestion),
              `${review} documento${review === 1 ? '' : 's'} por revisar`,
              'Órdenes recibidas que necesitan confirmación',
            ),
          ]
        : [],
    },
    {
      key: 'ord',
      title: 'Órdenes por verificar',
      count: orders.length,
      more: '#/ordenes?estado=pendiente',
      rows: orders.map((o) => {
        const p = orderProgress(s, o)
        return row(
          o.id,
          '#/ordenes/' + o.id,
          <span className="w-12 shrink-0 text-sm font-bold text-brand">{o.id}</span>,
          patientName(s, o.patient),
          `${clientName(s, o.client)} · ${fdate(o.createdAt)} · ${p.valid}/${p.authorized} u.`,
          <VerifBadge s={orderStatus(s, o)} />,
        )
      }),
    },
    {
      key: 'stock',
      title: 'Discos por reponer',
      count: restock.length,
      more: '#/inventario?estado=reponer',
      rows: restock.map(({ r, qty, min }) =>
        row(
          r.id,
          '#/inventario?estado=reponer',
          <StockBadge qty={qty} min={min} />,
          `${r.name} · ${nm(s.catalogs.brands, r.brand)} ${nm(s.catalogs.discTypes, r.type)}`,
          `${qty} disponible${qty === 1 ? '' : 's'} · mínimo ${min}`,
          <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => go('/inventario?ingreso=' + r.id)}>
            Ingreso
          </Button>,
        ),
      ),
    },
  ]
  const sections = all.filter((x) => x.rows.length)
  // Cada tipo muestra al menos una fila; el resto del espacio se reparte por orden de urgencia
  const shown = sections.map(() => 1)
  let left = MAX_ROWS - sections.length
  sections.forEach((sec, i) => {
    const extra = Math.min(left, sec.rows.length - 1, 1)
    shown[i] += Math.max(0, extra)
    left -= Math.max(0, extra)
  })
  const totalCount = sections.reduce((a, x) => a + x.count, 0)

  return (
    <Card title="Pendientes" icon={ListTodo} pad={false} subtitle={totalCount ? `${totalCount} asunto(s) por atender` : 'Nada pendiente'}>
      {!sections.length ? (
        <Empty icon={CheckCircle2} title="Todo en orden" body="No hay discrepancias, documentos, órdenes por verificar ni discos por reponer." />
      ) : (
        <div className="divide-y divide-line/70">
          {sections.map((sec, i) => (
            <div key={sec.key}>
              <div className="flex items-center justify-between bg-canvas/50 px-5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                <span>
                  {sec.title} · {sec.count}
                </span>
                {sec.count > shown[i] && (
                  <a href={sec.more} className="normal-case tracking-normal text-accent-600 hover:underline">
                    Ver todo
                  </a>
                )}
              </div>
              <div className="divide-y divide-line/50">{sec.rows.slice(0, shown[i])}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
