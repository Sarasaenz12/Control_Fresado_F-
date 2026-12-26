// ===== Configuración › Stock mínimo, desde el servidor =====
// Un mínimo general y, si hace falta, uno propio por referencia, que manda sobre el general. Un 0 propio deja esa
// referencia sin aviso. El aviso vive solo en la app.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Button, Card } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { StockStatus } from '../StockStatus'
import { minStockDraft } from '../../domain/catalogsApi'
import { useUpdateReference } from '../../services/queries/catalogs'
import { useGeneralMinStockQuery, useSetGeneralMinStock, useStockQuery, type StockRow } from '../../services/queries/inventory'

const text = (n: number | null) => (n === null ? '' : String(n))

/** Campo de un mínimo con su «Guardar»; vacío lo quita. Quien lo usa le pone `key` con el valor guardado. */
function MinStockInput({
  label,
  saved,
  placeholder,
  onSave,
}: {
  label: string
  saved: number | null
  placeholder: string
  onSave: (v: number | null) => void
}) {
  const [value, setValue] = useState(text(saved))
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    const r = minStockDraft(value)
    setError(r.error)
    if (!r.error) onSave(r.minStock)
  }
  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          aria-label={label}
          type="number"
          min={0}
          inputMode="numeric"
          className="input w-28"
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button size="sm" variant="primary" disabled={value.trim() === text(saved)} onClick={save}>
          Guardar
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-bad">{error}</p>}
    </div>
  )
}

const ownMin = (r: StockRow) => (r.usesGeneralMin ? null : r.minStock)

function minText(r: StockRow) {
  if (r.usesGeneralMin) return `usa el general (${r.minStock})`
  return r.minStock === null ? 'sin mínimo' : 'mínimo propio'
}

export function MinStockFromApi() {
  const { toast } = useApp()
  const general = useGeneralMinStockQuery()
  const setGeneral = useSetGeneralMinStock()
  const stock = useStockQuery()
  const update = useUpdateReference()
  const done = (title: string) => ({
    onSuccess: () => toast({ tone: 'ok', title }),
    onError: (e: unknown) => toast({ tone: 'bad', title: 'No se pudo guardar', body: errorMessage(e) }),
  })
  return (
    <div className="space-y-4">
      <Card title="Mínimo general" subtitle="Vale para todas las referencias que no tienen un mínimo propio.">
        <QueryState query={general} loadingLabel="Cargando mínimo general…">
          {({ minStock }) => (
            <MinStockInput
              key={text(minStock)}
              label="Stock mínimo general"
              saved={minStock}
              placeholder="Sin definir"
              onSave={(v) => setGeneral.mutate(v, done(v === null ? 'Sin mínimo general' : `Mínimo general: ${v}`))}
            />
          )}
        </QueryState>
        <p className="mt-2 text-xs text-ink-3">Avisa «Stock bajo» cuando quedan menos discos disponibles que el mínimo.</p>
      </Card>
      <Card title="Mínimo por referencia" subtitle="Escribe uno propio, o déjalo vacío para usar el general. Con 0, esa referencia no avisa." pad={false}>
        <QueryState query={stock} loadingLabel="Cargando referencias…" emptyTitle="Sin referencias" emptyBody="Se crean en «Referencias de discos».">
          {(rows) => (
            <ul className="divide-y divide-line/70">
              {rows.map((r) => (
                <li key={r.referenceId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1 basis-56">
                    <span className="block text-sm font-semibold">{r.name}</span>
                    <span className="block text-xs text-ink-3">
                      {r.material} · {r.brand} · {r.discType} · {r.available} disponibles · {minText(r)}
                    </span>
                  </span>
                  <StockStatus row={r} />
                  <MinStockInput
                    key={text(ownMin(r))}
                    label={`Stock mínimo de ${r.name} ${r.material} ${r.brand} ${r.discType}`}
                    saved={ownMin(r)}
                    placeholder={r.usesGeneralMin ? text(r.minStock) : '—'}
                    onSave={(v) =>
                      update.mutate({ id: r.referenceId, minStock: v }, done(v === null ? `${r.name}: sin mínimo propio` : `${r.name}: mínimo ${v}`))
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
    </div>
  )
}
