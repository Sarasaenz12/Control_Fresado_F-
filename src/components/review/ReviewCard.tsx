import { FileText, Image as ImageIcon, Gauge } from 'lucide-react'
import type { ReviewDoc } from '../../models/types'
import { Badge, cx } from '../ui'
import { ISSUE_LABEL, fdatetime } from '../../domain/labels'
import { RESOLUTION_LABEL, qualityTone } from '../../domain/reviewDocs'

const BAR = { bad: 'bg-bad', warn: 'bg-warn', ok: 'bg-ok' }

/** Tarjeta de un documento de la bandeja: archivo, motivo, estado y calidad de lectura. */
export function ReviewCard({ d }: { d: ReviewDoc }) {
  return (
    <a href={'#/ordenes/revision/' + d.id} className="card flex flex-col gap-3 p-4 transition hover:border-brand hover:shadow-pop">
      <div className="flex items-start gap-3">
        <span
          className={cx(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            d.status === 'pendiente' ? 'bg-warn-bg text-warn' : 'bg-ok-bg text-ok',
          )}
        >
          {d.kind === 'foto' ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{d.fileName}</p>
          <p className="text-xs text-ink-3">
            {d.source} · {fdatetime(d.receivedAt)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={d.status === 'pendiente' ? 'warn' : 'mute'}>{ISSUE_LABEL[d.issue]}</Badge>
        {d.extracted.orderId && <Badge tone="brand">Orden {d.extracted.orderId}</Badge>}
        {d.status !== 'pendiente' && <Badge tone="ok">{RESOLUTION_LABEL[d.status]}</Badge>}
      </div>
      <p className="line-clamp-2 text-sm text-ink-2">{d.issueDetail}</p>
      <div className="mt-auto flex items-center gap-2 text-xs text-ink-3">
        <Gauge className="h-3.5 w-3.5" />
        Calidad de lectura {d.quality}%
        <div className="h-1 flex-1 rounded-full bg-canvas">
          <div className={cx('h-1 rounded-full', BAR[qualityTone(d.quality)])} style={{ width: d.quality + '%' }} />
        </div>
      </div>
    </a>
  )
}
