// ===== Existencias por referencia, leídas del servidor (primer módulo migrado a la capa de datos) =====
import React from 'react'
import { PackageSearch } from 'lucide-react'
import { Badge, DataTable } from './ui'
import { QueryState } from './QueryState'
import { useStockQuery, type StockRow } from '../services/queries/inventory'

function StockStatus({ row }: { row: StockRow }) {
  if (row.available <= 0)
    return (
      <Badge tone="bad" dot>
        Agotado
      </Badge>
    )
  if (row.lowStock)
    return (
      <Badge tone="warn" dot>
        Stock bajo
      </Badge>
    )
  return (
    <Badge tone="ok" dot>
      Disponible
    </Badge>
  )
}

/** Una fila por referencia con disponibles, en uso y retirados, y el aviso de stock bajo que calcula el servidor. */
export function StockFromApi({ onlyLow }: { onlyLow?: boolean }) {
  const query = useStockQuery({ onlyLow })
  return (
    <QueryState
      query={query}
      loadingLabel="Cargando existencias…"
      emptyTitle={onlyLow ? 'Ninguna referencia necesita reposición' : 'Aún no hay referencias'}
      emptyBody={onlyLow ? undefined : 'Cuando se registren referencias e ingresos, sus existencias aparecen aquí.'}
    >
      {(rows) => (
        <div>
          <p className="px-4 py-2 text-xs text-ink-3">
            <PackageSearch className="mr-1 inline h-3.5 w-3.5" />
            {rows.reduce((a, r) => a + r.available, 0)} discos disponibles en {rows.length} referencias
          </p>
          <DataTable
            rows={rows}
            rowKey={(r) => r.referenceId}
            columns={[
              { key: 'n', label: 'Referencia', render: (r) => <b>{r.name}</b> },
              { key: 'm', label: 'Material', render: (r) => r.material },
              { key: 'b', label: 'Marca', render: (r) => r.brand },
              { key: 't', label: 'Tipo', render: (r) => r.discType },
              { key: 'a', label: 'Disponibles', align: 'right', render: (r) => <b className="text-base">{r.available}</b> },
              { key: 'u', label: 'En uso', align: 'right', render: (r) => r.inUse },
              { key: 'r', label: 'Retirados', align: 'right', render: (r) => r.retired },
              { key: 'min', label: 'Mínimo', align: 'right', render: (r) => (r.minStock === null ? 'General' : r.minStock) },
              { key: 's', label: 'Estado', render: (r) => <StockStatus row={r} /> },
            ]}
            mobileCard={(r) => (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <b>{r.name}</b>
                  <StockStatus row={r} />
                </div>
                <p className="text-xs text-ink-3">
                  {r.material} · {r.brand} {r.discType}
                </p>
                <p className="mt-1 text-sm">
                  <b className="text-lg">{r.available}</b> disponibles · {r.inUse} en uso · {r.retired} retirados
                </p>
              </div>
            )}
          />
        </div>
      )}
    </QueryState>
  )
}
