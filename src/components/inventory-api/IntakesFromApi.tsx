// ===== Ingresos de discos (facturas de compra), leídos del servidor =====
// Tocar un ingreso abre su ficha con el documento de la factura.
import { useState } from 'react'
import { FileText } from 'lucide-react'
import { DataTable } from '../ui'
import { QueryState } from '../QueryState'
import type { Filters } from '../../models/types'
import { fdate } from '../../domain/labels'
import { inPeriod } from '../../domain/inventoryView'
import { useIntakesQuery } from '../../services/queries/inventory'
import { IntakeDetailFromApi } from './IntakeDetailFromApi'

/** Una fila por ingreso del periodo elegido: fecha, factura, proveedor y discos recibidos; el más reciente primero. */
export function IntakesFromApi({ f }: { f: Filters }) {
  const query = useIntakesQuery()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <QueryState
        query={query}
        loadingLabel="Cargando ingresos…"
        emptyTitle="Aún no hay ingresos"
        emptyBody="Cuando registres un ingreso con su factura de compra, aparece aquí."
      >
        {(all) => {
          const rows = all.filter((r) => inPeriod(r.date, f))
          return (
            <div>
              <p className="px-4 py-2 text-xs text-ink-3">
                {rows.length} ingreso(s) · {rows.reduce((a, r) => a + r.total, 0)} discos recibidos en el periodo
              </p>
              <DataTable
                rows={rows}
                rowKey={(r) => r.id}
                onRow={(r) => setOpen(r.id)}
                columns={[
                  { key: 'f', label: 'Fecha', render: (r) => fdate(r.date) },
                  { key: 'n', label: 'Factura', render: (r) => <b>{r.invoiceNumber}</b> },
                  { key: 's', label: 'Proveedor', render: (r) => r.supplier },
                  { key: 't', label: 'Discos', align: 'right', render: (r) => <b>{r.total}</b> },
                ]}
                mobileCard={(r) => (
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 shrink-0 text-brand" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{r.invoiceNumber}</p>
                      <p className="text-xs text-ink-3">
                        {fdate(r.date)} · {r.supplier}
                      </p>
                    </div>
                    <b>{r.total}</b>
                  </div>
                )}
              />
            </div>
          )
        }}
      </QueryState>
      <IntakeDetailFromApi id={open} onClose={() => setOpen(null)} />
    </>
  )
}
