import { useState } from 'react'
import { Check } from 'lucide-react'
import { useApp } from '../../store/store'
import { Button, Card, Field } from '../ui'
import { minStockOf, referenceFull, stockByReference } from '../../domain/inventory'
import { StockBadge } from '../inventory'
import { nm } from '../domain'
import { parseMinStock } from '../../domain/catalogAdmin'

/** Configuración de stock mínimo: valor general y personalización por referencia. */
export function MinStockPanel() {
  const { s, act, toast } = useApp()
  const [general, setGeneral] = useState(String(s.settings.inventory.minStock))
  const [draft, setDraft] = useState<Record<string, string>>({})
  const stock = stockByReference(s)
  const c = s.catalogs
  const refs = c.references.filter((r) => r.active)
  const saveGeneral = () => {
    const parsed = parseMinStock(general, true)
    if (!parsed.ok || parsed.value === undefined) {
      toast({ tone: 'bad', title: 'Mínimo general no válido', body: 'Debe ser un número entero igual o mayor que 0.' })
      return
    }
    const v = parsed.value
    act.updateSettings({ inventory: { ...s.settings.inventory, minStock: v } })
    toast({ tone: 'ok', title: `Mínimo general: ${v}`, body: 'Los estados de existencias y los avisos se actualizaron.' })
  }
  const saveRef = (id: string, value: string | undefined) => {
    const r = c.references.find((x) => x.id === id)!
    const parsed = parseMinStock(value)
    if (!parsed.ok) {
      toast({ tone: 'bad', title: 'Mínimo no válido', body: 'Debe ser un número entero igual o mayor que 0.' })
      return
    }
    const v = parsed.value
    act.upsertCatalog('references', { ...r, minStock: v })
    setDraft((d) => {
      const n = { ...d }
      delete n[id]
      return n
    })
    toast({ tone: 'ok', title: v === undefined ? `${r.name}: usa el mínimo general` : `${r.name}: mínimo ${v}` })
  }
  return (
    <div className="space-y-4">
      <Card title="Mínimo general" subtitle="Se aplica a todas las referencias que no tienen un mínimo propio.">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Stock mínimo general" className="w-48">
            <input type="number" min={0} inputMode="numeric" className="input" value={general} onChange={(e) => setGeneral(e.target.value)} />
          </Field>
          <Button variant="primary" icon={Check} onClick={saveGeneral} disabled={general === String(s.settings.inventory.minStock)}>
            Guardar
          </Button>
          <p className="pb-2 text-xs text-ink-3">Disponible: más que el mínimo · Stock bajo: mayor que 0 e igual o menor al mínimo · Agotado: 0.</p>
        </div>
      </Card>
      <Card title="Mínimo por referencia" subtitle="Personaliza el mínimo de una referencia o déjalo vacío para usar el general." pad={false}>
        <div className="divide-y divide-line/70">
          {refs.map((r) => {
            const qty = stock.get(r.id) ?? 0
            const val = draft[r.id] ?? (r.minStock === undefined ? '' : String(r.minStock))
            const changed = draft[r.id] !== undefined && draft[r.id] !== (r.minStock === undefined ? '' : String(r.minStock))
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{referenceFull(s, r.id)}</span>
                  <span className="block text-xs text-ink-3">
                    {nm(c.materials, r.material)} · {qty} disponibles ·{' '}
                    {r.minStock === undefined ? `usa el mínimo general (${s.settings.inventory.minStock})` : 'mínimo propio'}
                  </span>
                </span>
                <StockBadge qty={qty} min={minStockOf(s, r)} />
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label={`Stock mínimo de ${referenceFull(s, r.id)}`}
                  className="input h-9 w-24"
                  value={val}
                  placeholder={String(s.settings.inventory.minStock)}
                  onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })}
                />
                <Button size="sm" variant="primary" disabled={!changed} onClick={() => saveRef(r.id, draft[r.id])}>
                  Guardar
                </Button>
                {r.minStock !== undefined && (
                  <Button size="sm" variant="ghost" onClick={() => saveRef(r.id, undefined)}>
                    Usar general
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
