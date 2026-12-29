// ===== Gráficas (Recharts) con estilo unificado =====
import React, { useRef } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { Download, Image as ImageIcon } from 'lucide-react'
import { toPng } from 'html-to-image'
import { brand } from '../theme/brand'
import type { ChartType } from '../models/types'
import type { Point } from '../domain/analytics'
import { Empty, IconButton } from './ui'
import { BarChart3 } from 'lucide-react'

export const C = brand.chart
const frame = brand.chartFrame
const axis = { fontSize: 11, fill: frame.axis }
const grid = { stroke: frame.grid, strokeDasharray: '3 3', vertical: false }

export function ChartTooltip({ active, payload, label, unit }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      {label !== undefined && <p className="mb-1 font-semibold text-ink">{label}</p>}
      {payload.map((p: any) => (
        <p key={p.dataKey + p.name} className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          {p.name}: <b className="text-ink">{p.value}</b>
          {unit ? ` ${unit}` : ''}
        </p>
      ))}
    </div>
  )
}

export function SimpleChart({
  data,
  type,
  height = 260,
  unit,
  valueName = 'Valor',
  color,
}: {
  data: Point[]
  type: ChartType
  height?: number
  unit?: string
  valueName?: string
  color?: string
}) {
  if (!data.length) return <Empty icon={BarChart3} title="Sin datos para mostrar" body="No hay registros que coincidan con los filtros seleccionados." />
  const c0 = color ?? C[0]
  const rows = data.map((d) => ({ name: d.label, [valueName]: d.value }))
  if (type === 'table') {
    const sum = data.reduce((a, d) => a + d.value, 0)
    return (
      <div className="max-h-[320px] overflow-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-canvas">
            <tr>
              <th className="th">Grupo</th>
              <th className="th text-right">{valueName}</th>
              <th className="th text-right">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {data.map((d) => (
              <tr key={d.key}>
                <td className="td">{d.label}</td>
                <td className="td text-right tabular-nums font-semibold">{d.value}</td>
                <td className="td text-right tabular-nums text-ink-3">{sum ? Math.round((d.value / sum) * 100) : 0}%</td>
              </tr>
            ))}
            <tr className="bg-canvas/60 font-semibold">
              <td className="td">Total</td>
              <td className="td text-right tabular-nums">{sum}</td>
              <td className="td" />
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
  if (type === 'pie' || type === 'donut') {
    const top = data.slice(0, 7)
    const rest = data.slice(7).reduce((a, d) => a + d.value, 0)
    const pie = [...top.map((d) => ({ name: d.label, value: d.value })), ...(rest ? [{ name: 'Otros', value: rest }] : [])]
    return (
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={pie}
            dataKey="value"
            nameKey="name"
            innerRadius={type === 'donut' ? '58%' : 0}
            outerRadius="82%"
            paddingAngle={type === 'donut' ? 2 : 0}
            stroke={frame.surface}
            strokeWidth={2}
          >
            {pie.map((_, i) => (
              <Cell key={i} fill={C[i % C.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip unit={unit} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    )
  }
  if (type === 'line' || type === 'area') {
    return (
      <ResponsiveContainer width="100%" height={height}>
        {type === 'line' ? (
          <LineChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
            <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<ChartTooltip unit={unit} />} />
            <Line type="monotone" dataKey={valueName} stroke={c0} strokeWidth={2.5} dot={{ r: 3, fill: c0 }} activeDot={{ r: 5 }} />
          </LineChart>
        ) : (
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c0} stopOpacity={0.25} />
                <stop offset="100%" stopColor={c0} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...grid} />
            <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
            <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<ChartTooltip unit={unit} />} />
            <Area type="monotone" dataKey={valueName} stroke={c0} strokeWidth={2.5} fill="url(#ga)" />
          </AreaChart>
        )}
      </ResponsiveContainer>
    )
  }
  const horizontal = type === 'hbar'
  const h = horizontal ? Math.max(height, data.length * 30 + 20) : height
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={rows} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, left: horizontal ? 8 : -18, bottom: 0 }}>
        <CartesianGrid {...grid} vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={axis} tickLine={false} axisLine={false} width={110} />
          </>
        ) : (
          <>
            <XAxis
              dataKey="name"
              tick={axis}
              tickLine={false}
              axisLine={false}
              interval={0}
              angle={data.length > 8 ? -30 : 0}
              textAnchor={data.length > 8 ? 'end' : 'middle'}
              height={data.length > 8 ? 50 : 24}
            />
            <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          </>
        )}
        <Tooltip cursor={{ fill: frame.hover }} content={<ChartTooltip unit={unit} />} />
        <Bar dataKey={valueName} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={36}>
          {rows.map((_, i) => (
            <Cell key={i} fill={c0} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

const SERIES = (i: number) => [C[3], C[0], C[1], C[4], C[2], ...C.slice(5), '#9AA0B0', '#C9B37E', '#7F8BA8'][i % (C.length + 3)]
export function MultiBar({
  data,
  keys,
  height = 260,
  stacked,
  line,
  unit,
}: {
  data: Record<string, any>[]
  keys: string[]
  height?: number
  stacked?: boolean
  line?: boolean
  unit?: string
}) {
  if (!data.length) return <Empty icon={BarChart3} title="Sin datos" body="No hay registros con los filtros seleccionados." />
  return (
    <ResponsiveContainer width="100%" height={height}>
      {line ? (
        <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip content={<ChartTooltip unit={unit} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          {keys.map((k, i) => (
            <Line key={k} dataKey={k} stroke={SERIES(i)} strokeWidth={2} dot={{ r: 3 }} />
          ))}
        </LineChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: frame.hover }} content={<ChartTooltip unit={unit} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          {keys.map((k, i) => (
            <Bar
              key={k}
              dataKey={k}
              stackId={stacked ? 'a' : undefined}
              fill={SERIES(i)}
              radius={stacked ? (i === keys.length - 1 ? [5, 5, 0, 0] : 0) : [5, 5, 0, 0]}
              maxBarSize={stacked ? 36 : 22}
            />
          ))}
        </BarChart>
      )}
    </ResponsiveContainer>
  )
}

/** Tabla de datos para series desglosadas. */
export function SeriesTable({ data, keys }: { data: Record<string, any>[]; keys: string[] }) {
  if (!data.length) return <Empty icon={BarChart3} title="Sin datos" />
  return (
    <div className="max-h-[380px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface">
          <tr className="text-left text-xs text-ink-3">
            <th className="py-2 pr-3">Grupo</th>
            {keys.map((k) => (
              <th key={k} className="px-2 text-right">
                {k}
              </th>
            ))}
            <th className="px-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.label} className="border-t border-line">
              <td className="py-2 pr-3 font-medium">{r.label}</td>
              {keys.map((k) => (
                <td key={k} className="px-2 text-right tabular-nums">
                  {r[k] || '—'}
                </td>
              ))}
              <td className="px-2 text-right font-semibold tabular-nums">{keys.reduce((a, k) => a + (+r[k] || 0), 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Contenedor exportable a PNG (exportación local real). */
export function ExportablePng({ name, children }: { name: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const exportPng = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: frame.surface, pixelRatio: 2 })
    const a = document.createElement('a')
    a.href = url
    a.download = `${name.replace(/\s+/g, '_')}.png`
    a.click()
  }
  return (
    <div className="relative">
      <div className="no-print absolute -top-11 right-0 z-10">
        <IconButton icon={ImageIcon} label="Exportar PNG" onClick={exportPng} />
      </div>
      <div ref={ref} className="bg-surface">
        {children}
      </div>
    </div>
  )
}
export { Download }

/** Tarjeta de gráfica con exportación PNG real. */
export function ChartCard({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
  exportName,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ElementType
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  exportName?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const Icon = icon
  const exportPng = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: frame.surface, pixelRatio: 2, filter: (n) => !(n as HTMLElement).classList?.contains('no-print') })
    const a = document.createElement('a')
    a.href = url
    a.download = `${(exportName ?? String(title)).replace(/[^\wáéíóúñ-]+/gi, '_')}.png`
    a.click()
  }
  return (
    <section ref={ref} className={`card ${className ?? ''}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 sm:px-5">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold">
            {Icon && <Icon className="h-[18px] w-[18px] text-brand" />}
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
        </div>
        <div className="no-print flex shrink-0 items-center gap-1">
          {action}
          <IconButton icon={ImageIcon} label="Exportar gráfica como PNG" onClick={exportPng} />
        </div>
      </header>
      <div className="px-2 pb-4 pt-2 sm:px-4">{children}</div>
    </section>
  )
}
