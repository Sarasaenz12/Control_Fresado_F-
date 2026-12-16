import { useState } from 'react'
import { FileText, ZoomIn, ZoomOut, Download } from 'lucide-react'
import type { Order } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Card, Empty, cx } from '../ui'
import { OrderPaper } from '../domain'
import { fdate } from '../../domain/labels'

/** Documentos originales de la orden con visor (zoom e impresión). */
export function DocsTab({ o }: { o: Order }) {
  const { s } = useApp()
  const [sel, setSel] = useState(o.documents[0]?.id)
  const [zoom, setZoom] = useState(1)
  if (!o.documents.length)
    return (
      <Card>
        <Empty icon={FileText} title="Sin documentos originales" body="Esta orden se registró manualmente sin PDF asociado." />
      </Card>
    )
  const doc = o.documents.find((d) => d.id === sel) ?? o.documents[0]
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card title="Documentos" pad={false}>
        <div className="p-2">
          {o.documents.map((d) => (
            <button
              key={d.id}
              onClick={() => setSel(d.id)}
              className={cx('flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left', d.id === doc.id ? 'bg-brand-50' : 'hover:bg-canvas')}
            >
              <FileText className="mt-0.5 h-4 w-4 text-brand" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{d.name}</span>
                <span className="block text-[11px] text-ink-3">
                  {d.source} · {fdate(d.receivedAt)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Card>
      <Card
        title={doc.name}
        subtitle="Documento original conservado"
        action={
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" icon={ZoomOut} onClick={() => setZoom(Math.max(0.6, zoom - 0.2))} aria-label="Alejar" />
            <Button size="sm" variant="ghost" icon={ZoomIn} onClick={() => setZoom(Math.min(1.8, zoom + 0.2))} aria-label="Acercar" />
            <Button size="sm" icon={Download} onClick={() => window.print()}>
              Imprimir
            </Button>
          </div>
        }
      >
        <div className="overflow-auto rounded-xl bg-canvas p-4">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }} className="transition-transform">
            <OrderPaper s={s} order={o} fileName={doc.name} />
          </div>
        </div>
      </Card>
    </div>
  )
}
