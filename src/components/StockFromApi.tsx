// ===== Existencias por referencia, leídas del servidor (primer módulo migrado a la capa de datos) =====
// Filtros por material, tamaño y color (los aplica el servidor) y la búsqueda de la página; en reposición, de menos a
// más existencias. El aviso de stock bajo solo vive dentro de la app.
import React, { useState } from 'react'
import { PackageSearch } from 'lucide-react'
import { Badge, Button, DataTable, Select } from './ui'
import { QueryState } from './QueryState'
import { EMPTY_STOCK_FILTER, sizeOptions, stockQuery, visibleStock, type StockApiFilter } from '../domain/stockApi'
import { useCatalogQuery } from '../services/queries/catalogs'
import { useReferencesQuery, useStockQuery, type StockRow } from '../services/queries/inventory'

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

const activeOptions = (items: { id: string; name: string; active: boolean }[] = []) =>
  items.filter((i) => i.active).map((i) => ({ value: i.id, label: i.name }))

/** Material, tamaño y color: los tres filtros que acepta el servidor. */
function StockFilters({ f, onChange }: { f: StockApiFilter; onChange: (f: StockApiFilter) => void }) {
  const materials = useCatalogQuery('materials')
  const colors = useCatalogQuery('colors')
  const refs = useReferencesQuery()
  const set = (p: Partial<StockApiFilter>) => onChange({ ...f, ...p })
  const any = f.materialId || f.size || f.colorId
  return (
    <div className="grid grid-cols-2 gap-2 border-b border-line px-4 py-3 sm:flex sm:items-center">
      <Select
        aria-label="Material"
        value={f.materialId}
        onChange={(materialId) => set({ materialId })}
        placeholder="Todo material"
        options={activeOptions(materials.data)}
        className="sm:w-44"
      />
      <Select
        aria-label="Tamaño"
        value={f.size}
        onChange={(size) => set({ size })}
        placeholder="Todo tamaño"
        options={sizeOptions(refs.data ?? [])}
        className="sm:w-40"
      />
      <Select
        aria-label="Color"
        value={f.colorId}
        onChange={(colorId) => set({ colorId })}
        placeholder="Todo color"
        options={activeOptions(colors.data)}
        className="sm:w-36"
      />
      {any && (
        <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_STOCK_FILTER)}>
          Limpiar
        </Button>
      )}
    </div>
  )
}

/** Una fila por referencia con disponibles, en uso y retirados, y el aviso de stock bajo que calcula el servidor. */
export function StockFromApi({ onlyLow = false, q = '' }: { onlyLow?: boolean; q?: string }) {
  const [f, setF] = useState<StockApiFilter>(EMPTY_STOCK_FILTER)
  const query = useStockQuery(stockQuery(f, onlyLow))
  return (
    <>
      <StockFilters f={f} onChange={setF} />
      <StockTable query={query} onlyLow={onlyLow} q={q} filtered={f !== EMPTY_STOCK_FILTER} />
    </>
  )
}

function StockTable({ query, onlyLow, q, filtered }: { query: ReturnType<typeof useStockQuery>; onlyLow: boolean; q: string; filtered: boolean }) {
  return (
    <QueryState
      query={query}
      loadingLabel="Cargando existencias…"
      emptyTitle={filtered ? 'Ninguna referencia con esos filtros' : onlyLow ? 'Ninguna referencia necesita reposición' : 'Aún no hay referencias'}
      emptyBody={filtered || onlyLow ? undefined : 'Cuando se registren referencias e ingresos, sus existencias aparecen aquí.'}
    >
      {(all) => {
        const rows = visibleStock(all, q, onlyLow)
        return (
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
        )
      }}
    </QueryState>
  )
}
