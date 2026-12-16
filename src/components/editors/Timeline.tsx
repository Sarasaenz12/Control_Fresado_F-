import React from 'react'
import {
  ClipboardPlus,
  RefreshCw,
  CreditCard,
  ShieldCheck,
  ScanLine,
  AlertTriangle,
  RotateCcw,
  PencilLine,
  Trash2,
  Disc3,
  Upload,
  FileText,
  Settings2,
  GitCompareArrows,
  Boxes,
} from 'lucide-react'
import type { AppState, AuditEvent, AuditType } from '../../models/types'
import { cx } from '../ui'
import { fdatetime } from '../../domain/labels'
import { discLabelById } from '../../domain/inventory'

const EV_ICON: Record<AuditType, [React.ElementType, string]> = {
  orden_creada: [ClipboardPlus, 'bg-brand-50 text-brand'],
  sincronizacion: [RefreshCw, 'bg-info-bg text-info'],
  pago: [CreditCard, 'bg-ok-bg text-ok'],
  autorizacion: [ShieldCheck, 'bg-ok-bg text-ok'],
  verificacion: [ScanLine, 'bg-accent-100 text-brand'],
  discrepancia: [AlertTriangle, 'bg-bad-bg text-bad'],
  reproceso: [RotateCcw, 'bg-warn-bg text-warn'],
  correccion: [PencilLine, 'bg-info-bg text-info'],
  eliminacion: [Trash2, 'bg-mute-bg text-mute'],
  disco: [Disc3, 'bg-brand-50 text-brand'],
  importacion: [Upload, 'bg-brand-50 text-brand'],
  documento: [FileText, 'bg-warn-bg text-warn'],
  catalogo: [Settings2, 'bg-mute-bg text-mute'],
  conflicto: [GitCompareArrows, 'bg-warn-bg text-warn'],
  inventario: [Boxes, 'bg-accent-100 text-brand'],
}

/** Historial de eventos: qué pasó, cuándo, motivo, antes y después, y enlaces a la orden o el disco. */
export function Timeline({ events, s, showOrder }: { events: AuditEvent[]; s: AppState; showOrder?: boolean }) {
  return (
    <ol className="relative space-y-1">
      {events.map((e, i) => {
        const [Icon, cls] = EV_ICON[e.type]
        return (
          <li key={e.id} className="relative flex gap-3 pb-3">
            {i < events.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-28px)] w-px bg-line" />}
            <span className={cx('relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', cls)}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className="text-sm font-semibold">{e.title}</p>
                <span className="text-[11px] text-ink-3">{fdatetime(e.at)}</span>
              </div>
              {e.detail && <p className="text-xs text-ink-2">{e.detail}</p>}
              {e.reason && (
                <p className="mt-1 text-xs">
                  <span className="font-semibold text-ink-2">Motivo:</span> <span className="text-ink-2">{e.reason}</span>
                </p>
              )}
              {(e.before || e.after) && (
                <div className="mt-1.5 grid gap-1 text-[11px] sm:grid-cols-2">
                  {e.before && (
                    <div className="rounded-lg bg-bad-bg/60 px-2 py-1 text-ink-2">
                      <b className="text-bad">Antes:</b> {e.before}
                    </div>
                  )}
                  {e.after && (
                    <div className="rounded-lg bg-ok-bg/70 px-2 py-1 text-ink-2">
                      <b className="text-ok">Después:</b> {e.after}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-1 flex flex-wrap gap-1.5">
                {showOrder && e.orderId && (
                  <a href={'#/ordenes/' + e.orderId} className="text-[11px] font-semibold text-accent-600 hover:underline">
                    Orden {e.orderId}
                  </a>
                )}
                {e.discId && s.discs.some((d) => d.id === e.discId) && (
                  <a href={'#/discos/' + e.discId} className="text-[11px] font-semibold text-accent-600 hover:underline">
                    {discLabelById(s, e.discId)}
                  </a>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
