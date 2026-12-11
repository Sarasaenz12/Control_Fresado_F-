// ===== Componentes específicos del dominio =====
import React from 'react'
import { Disc3, FileText, Image as ImageIcon } from 'lucide-react'
import type { AppState, AuthStatus, Disc, DiscStatus, LineStatus, Order, PaymentStatus, VerificationStatus } from '../models/types'
import { DISC_STATUS_LABEL, DISC_STATUS_TONE, PENDING_NUMBER } from '../domain/inventory'
import { AUTH_LABEL, AUTH_TONE, LINE_LABEL, LINE_TONE, PAY_LABEL, PAY_TONE, VERIF_LABEL, VERIF_TONE, fdate } from '../domain/labels'
import { Badge, cx } from './ui'
import { brand } from '../theme/brand'

export const VerifBadge = ({ s }: { s: VerificationStatus }) => (
  <Badge tone={VERIF_TONE[s]} dot>
    {VERIF_LABEL[s]}
  </Badge>
)
export const PayBadge = ({ s }: { s: PaymentStatus }) => <Badge tone={PAY_TONE[s]}>{PAY_LABEL[s]}</Badge>
export const LineBadge = ({ s }: { s: LineStatus }) => (
  <Badge tone={LINE_TONE[s]} dot>
    {LINE_LABEL[s]}
  </Badge>
)
export const AuthBadge = ({ s }: { s: AuthStatus }) => <Badge tone={AUTH_TONE[s]}>{AUTH_LABEL[s]}</Badge>
export const DiscStatusBadge = ({ s }: { s: DiscStatus }) => (
  <Badge tone={DISC_STATUS_TONE[s]} dot>
    {DISC_STATUS_LABEL[s]}
  </Badge>
)
/** Número de fresado o «Pendiente de asignar» (nunca se inventa un número). */
export function DiscNumber({ d, className }: { d: Disc; className?: string }) {
  return d.number ? (
    <span className={cx('font-bold', className)}>{d.number}</span>
  ) : (
    <span className={cx('font-semibold italic text-warn', className)}>{PENDING_NUMBER}</span>
  )
}

export const nm = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name ?? '—'
export const procName = (s: AppState, id: string) => nm(s.catalogs.procedures, id)
export const patientName = (s: AppState, id: string) => s.patients.find((p) => p.id === id)?.name ?? id
export const clientName = (s: AppState, id?: string) => s.clients.find((c) => c.id === id)?.name ?? '—'
export const clientOf = (s: AppState, id?: string) => s.clients.find((c) => c.id === id)

const MAT_COLOR: Record<string, string> = { zr: '#6D5DE8', pmma: '#9DBB2A', cera: '#E3B23C', cocr: '#7C8B90' }
export const matColor = (m: string) => MAT_COLOR[m] ?? brand.chart[3]

export function DiscChip({ s, id, qty, onClick }: { s: AppState; id: string; qty?: number; onClick?: () => void }) {
  const d = s.discs.find((x) => x.id === id)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink transition',
        onClick && 'hover:border-brand hover:text-brand',
      )}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d ? matColor(d.material) : '#ccc' }} />
      {d ? (d.number ?? PENDING_NUMBER) : '—'}
      {qty !== undefined && <span className="font-medium text-ink-3">× {qty}</span>}
    </button>
  )
}

export function DiscSpecs({ s, d, compact }: { s: AppState; d: Disc; compact?: boolean }) {
  const c = s.catalogs
  const ref = c.references.find((r) => r.id === d.reference)
  const items = [
    ['Material', nm(c.materials, d.material)],
    ['Marca', nm(c.brands, d.brand)],
    ...(d.type ? [['Tipo', nm(c.discTypes, d.type)]] : []),
    ['Color', nm(c.colors, d.color)],
    ['Altura', nm(c.thicknesses, d.thickness)],
    ['Área', d.area ? nm(c.areas, d.area) : 'Sin entregar'],
  ]
  if (compact)
    return (
      <span className="text-xs text-ink-2">
        {ref ? <b className="text-ink">{ref.name} · </b> : null}
        {items
          .filter((i) => i[0] !== 'Color' || !ref)
          .map((i) => i[1])
          .join(' · ')}
      </span>
    )
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-lg bg-canvas px-2.5 py-1.5">
          <div className="text-[10px] font-medium uppercase tracking-wide text-ink-3">{k}</div>
          <div className="text-sm font-semibold">{v}</div>
        </div>
      ))}
    </div>
  )
}

export function DiscIcon({ material, className }: { material: string; className?: string }) {
  const c = matColor(material)
  return (
    <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', className)} style={{ background: c + '22', color: c }}>
      <Disc3 className="h-5 w-5" />
    </span>
  )
}

/** Representación simulada del documento original de la orden (en la demo no hay PDF real). */
export function OrderPaper({
  s,
  order,
  fileName,
  blur = 0,
  illegible,
  patientLabel,
  rawLines,
}: {
  s: AppState
  order?: Partial<Order>
  fileName: string
  blur?: number
  illegible?: boolean
  patientLabel?: string
  rawLines?: string[]
}) {
  if (rawLines) order = { ...order, lines: [] }
  const client = clientOf(s, order?.client)
  return (
    <div className="relative mx-auto w-full max-w-[560px] overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-line bg-canvas/70 px-3 py-1.5 text-[11px] text-ink-3">
        <span className="flex items-center gap-1.5">
          {/\.(jpg|jpeg|png)$/i.test(fileName) ? <ImageIcon className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
          {fileName}
        </span>
        <span>Página 1 de 1</span>
      </div>
      <div
        className="space-y-4 p-6 font-serif text-[13px] text-[#222]"
        style={{ filter: `blur(${blur}px)${illegible ? ' contrast(0.3) brightness(1.3)' : ''}` }}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-lg font-bold tracking-wide text-brand">VANTIA</div>
            <div className="text-[10px] uppercase tracking-widest text-ink-3">Orden de trabajo · Laboratorio dental</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase text-ink-3">Orden N.º</div>
            <div className="text-xl font-bold">{order?.id ?? '_____'}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-y border-dashed border-line py-3 text-[12px]">
          <div>
            <span className="text-ink-3">Paciente: </span>
            {patientLabel ?? (order?.patient ? patientName(s, order.patient) : '____________')}
          </div>
          <div>
            <span className="text-ink-3">Fecha: </span>
            {order?.createdAt ? fdate(order.createdAt) : '___/___/____'}
          </div>
          <div>
            <span className="text-ink-3">Doctor: </span>
            {client?.name ?? '____________'}
          </div>
          <div>
            <span className="text-ink-3">Clínica: </span>
            {client?.clinic ?? '____________'}
          </div>
        </div>
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-[#333] text-left">
              <th className="py-1">Procedimiento</th>
              <th>Material</th>
              <th className="text-right">Cant.</th>
              <th className="text-right">Estado</th>
            </tr>
          </thead>
          <tbody>
            {(order?.lines ?? []).map((l) => (
              <tr key={l.id} className="border-b border-line">
                <td className="py-1.5">
                  {procName(s, l.procedure)}
                  {l.teeth ? ` (${l.teeth})` : ''}
                </td>
                <td>{l.material ? nm(s.catalogs.materials, l.material) : '—'}</td>
                <td className="text-right">{l.requested}</td>
                <td className="text-right">{l.authStatus === 'autorizado' ? 'Aprobado' : l.authStatus === 'rechazado' ? 'No aprobado' : 'Cotizar'}</td>
              </tr>
            ))}
            {rawLines?.map((r, i) => (
              <tr key={i} className="border-b border-line">
                <td className="py-1.5" colSpan={4}>
                  {r}
                </td>
              </tr>
            ))}
            {!order?.lines?.length && !rawLines?.length && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-ink-3">
                  · · · · · · · · · · · · · · ·
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="pt-6 text-[11px] text-ink-3">Observaciones: {order?.notes ?? '______________________________________'}</div>
        <div className="flex justify-end pt-4">
          <div className="w-40 border-t border-[#333] pt-1 text-center text-[10px]">Firma del doctor</div>
        </div>
      </div>
      <div className="absolute bottom-2 right-3 rounded bg-warn-bg px-1.5 py-0.5 text-[9px] font-semibold text-warn">Documento de demostración</div>
    </div>
  )
}

export function Logo({ compact, light }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand">
        <svg viewBox="0 0 64 64" className="h-6 w-6">
          <path d="M18 20l14 26 14-26" fill="none" stroke={brand.accentHex} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <div className="leading-none">
          <div className={cx('text-[17px] font-bold tracking-[0.08em]', light ? 'text-white' : 'text-ink')}>
            {brand.name}
            <span className="text-accent-600">.</span>
          </div>
          <div className={cx('mt-0.5 text-[10px] font-medium', light ? 'text-white/60' : 'text-ink-3')}>{brand.product}</div>
        </div>
      )}
    </div>
  )
}
