import { useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Receipt } from 'lucide-react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, Empty } from '../ui'
import { DISC_STATUS_LABEL, PENDING_NUMBER, referenceFull } from '../../domain/inventory'
import { filterInvoices, invoiceSummary } from '../../domain/inventoryView'
import { fdate } from '../../domain/labels'

/** Facturas de compra: cada ingreso con su número, proveedor, documento y el estado actual de sus discos. */
export function InvoicesTab({ f }: { f: Filters }) {
  const { s } = useApp()
  const [open, setOpen] = useState<string | null>(null)
  const rows = filterInvoices(s, f)
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">{rows.length} factura(s) de compra en el periodo</div>
      {!rows.length ? (
        <Empty icon={Receipt} title="Sin facturas en el periodo" body="Amplía el periodo o registra un ingreso con su número de factura." />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((inv) => {
            const { units, counts, numbered } = invoiceSummary(s, inv)
            const isOpen = open === inv.id
            return (
              <li key={inv.id}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : inv.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
                  aria-expanded={isOpen}
                >
                  {isOpen ? <ChevronDown className="h-4 w-4 text-ink-3" /> : <ChevronRight className="h-4 w-4 text-ink-3" />}
                  <FileText className="h-5 w-5 text-brand" />
                  <span className="min-w-0 flex-1">
                    <b>{inv.number ?? 'Sin número de factura'}</b>
                    {inv.source === 'importacion' && (
                      <Badge tone="info" className="ml-2">
                        Importada
                      </Badge>
                    )}
                    <span className="block text-xs text-ink-3">
                      {fdate(inv.date)} · {inv.supplier ?? 'Proveedor no indicado'}
                      {inv.document ? ` · ${inv.document}` : ''}
                    </span>
                  </span>
                  <span className="text-sm">
                    <b>{units.length}</b> discos
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {counts.map(([st, n]) => (
                      <Badge key={st} tone={st === 'disponible' ? 'ok' : st === 'en_uso' ? 'brand' : 'mute'}>
                        {n} {DISC_STATUS_LABEL[st].toLowerCase()}
                      </Badge>
                    ))}
                  </span>
                </button>
                {isOpen && (
                  <div className="bg-canvas/60 px-4 pb-3 pl-12 text-sm">
                    <p className="mb-2 text-xs text-ink-3">
                      {inv.lines.map((l) => `${l.qty} × ${referenceFull(s, l.reference)}`).join(' · ')}
                      {inv.notes ? ` · ${inv.notes}` : ''}
                    </p>
                    {numbered.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {numbered.map((u) => (
                          <a key={u.id} href={'#/discos/' + u.id} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs hover:border-brand">
                            <b>{u.number ?? PENDING_NUMBER}</b> · {DISC_STATUS_LABEL[u.status]}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-3">Todos los discos de esta factura siguen disponibles en inventario.</p>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
