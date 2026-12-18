import type React from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, FileQuestion, ListTodo, PackagePlus } from 'lucide-react'
import type { AppState, Order } from '../../models/types'
import { go } from '../../store/store'
import { Button, Card, Empty } from '../ui'
import { VerifBadge, clientName, nm, patientName, procName } from '../domain'
import { StockBadge } from '../inventory'
import { orderProgress, orderStatus } from '../../domain/rules'
import { DISC_TYPE_LABEL, fdate } from '../../domain/labels'
import type { restockList } from '../../domain/inventory'
import { rowsPerSection } from '../../domain/dashboard'

type Section = { key: string; title: string; count: number; more: string; rows: React.ReactNode[] }

/** Una sola lista de pendientes ordenada por urgencia: discrepancias, documentos, órdenes y reposición. */
export function PendingCard({ s, orders, restock }: { s: AppState; orders: Order[]; restock: ReturnType<typeof restockList> }) {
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
  const shown = rowsPerSection(sections.map((x) => x.rows.length))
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
