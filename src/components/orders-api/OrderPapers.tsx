// ===== Papeles de la orden: factura para el cliente y los dos tickets de 80 mm =====
// La factura se guarda tal como salió; si algo cambia se saca otra versión. Los tickets salen con la orden como está.
import { useState } from 'react'
import { Download, FileText, Printer } from 'lucide-react'
import { Alert, Badge, Button, Card } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { formatPrice } from '../../domain/productsApi'
import { invoiceFileName, outdatedInvoice, ticketFileName, type InvoiceApi, type TicketKind } from '../../domain/papersApi'
import { saveBlob } from '../../services/download'
import type { OrderApi } from '../../services/queries/orders'
import { downloadInvoice, downloadTicket, useInvoicesQuery, useIssueInvoice } from '../../services/queries/papers'

const TICKETS: { kind: TicketKind; label: string; hint: string }[] = [
  { kind: 'price-ticket', label: 'Ticket de precios', hint: 'Para el laboratorio, con precios.' },
  { kind: 'work-order', label: 'Orden de trabajo', hint: 'Para el técnico: sin precios, con el código del cliente.' },
]

export function OrderPapers({ o }: { o: OrderApi }) {
  const query = useInvoicesQuery(o.id)
  const issue = useIssueInvoice(o.id)
  const [problem, setProblem] = useState<string | null>(null)
  const invoices = query.data ?? []
  const outdated = o.cancellation ? null : outdatedInvoice(invoices, o.pricing.total)

  const run = (task: Promise<unknown>) => {
    setProblem(null)
    task.catch((e: unknown) => setProblem(errorMessage(e)))
  }
  const saveInvoice = async (i: InvoiceApi) => saveBlob(await downloadInvoice(o.id, i.id), invoiceFileName(o.number, i.version))
  const saveTicket = async (kind: TicketKind) => saveBlob(await downloadTicket(o.id, kind), ticketFileName(kind, o.number))

  return (
    <div role="region" aria-label="Factura y tickets">
      <Card title="Factura y tickets">
        <div className="space-y-3 text-sm">
          {problem && <Alert tone="bad">{problem}</Alert>}
          {outdated && <Alert tone="warn">{outdated}</Alert>}
          <QueryState
            query={query}
            loadingLabel="Cargando facturas…"
            emptyTitle="Sin facturas"
            emptyBody={o.cancellation ? 'La orden está cancelada.' : 'La que saques para el cliente queda guardada aquí.'}
          >
            {(list) => (
              <ul className="divide-y divide-line">
                {[...list].reverse().map((i) => (
                  <InvoiceRow key={i.id} i={i} onDownload={() => run(saveInvoice(i))} />
                ))}
              </ul>
            )}
          </QueryState>
          {!o.cancellation && (
            <>
              <Button size="sm" variant="primary" icon={FileText} loading={issue.isPending} onClick={() => run(issue.mutateAsync().then(saveInvoice))}>
                {invoices.length ? 'Sacar otra factura' : 'Sacar factura'}
              </Button>
              <ul className="space-y-2 border-t border-line pt-3">
                {TICKETS.map(({ kind, label, hint }) => (
                  <li key={kind} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-xs text-ink-3">{hint}</span>
                    </span>
                    <Button size="sm" icon={Printer} onClick={() => run(saveTicket(kind))} aria-label={`Descargar ${label.toLowerCase()}`}>
                      Descargar
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

function InvoiceRow({ i, onDownload }: { i: InvoiceApi; onDownload: () => void }) {
  const title = i.version === 1 ? 'Factura' : `Factura · versión ${i.version}`
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          {title} · {formatPrice(i.total)}
          {i.mayChange && <Badge tone="warn">Con trabajos sin precio</Badge>}
        </span>
        <span className="block text-xs text-ink-3">
          {fdatetime(i.issuedAt)} · la sacó {i.issuedBy}
        </span>
      </span>
      <Button size="sm" variant="ghost" icon={Download} onClick={onDownload} aria-label={`Descargar ${title.toLowerCase()}`} title="Descargar" />
    </li>
  )
}
