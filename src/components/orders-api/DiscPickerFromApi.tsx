// ===== Buscador de disco: se escribe el número y salen los que coinciden, con su referencia =====
// Solo los que alguna vez se entregaron: son los únicos con que se pudo fresar.
import { useState } from 'react'
import { CheckCircle2, Disc3 } from 'lucide-react'
import { Combobox } from '../combobox'
import { errorMessage } from '../QueryState'
import { Badge } from '../ui'
import { discSpecs, discTag, sameTag, searchDiscs } from '../../domain/verificationApi'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'
import { useReferencesQuery } from '../../services/queries/inventory'

/** Opciones a la vez: con más, es más rápido seguir escribiendo que recorrer la lista. */
const MAX_OPTIONS = 8

/** Los discos por su id y lo técnico de cada uno. */
export function useDiscCatalog() {
  const query = useDiscsQuery({})
  const references = useReferencesQuery().data
  const discs = query.data ?? []
  return {
    query,
    discs,
    byId: new Map(discs.map((d) => [d.id, d])),
    specsOf: (d: DiscApi) =>
      discSpecs(
        d,
        references?.find((r) => r.id === d.referenceId),
      ),
  }
}

export function DiscPickerFromApi({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const { query, discs, byId, specsOf } = useDiscCatalog()
  const selected = byId.get(value)
  const [text, setText] = useState('')
  const found = selected ? [] : searchDiscs(discs, specsOf, text)
  const pick = (d: DiscApi) => {
    setText(discTag(d))
    onChange(d.id)
  }
  // El número escrito completo elige el disco, sin tener que tocar la lista.
  const type = (t: string) => {
    setText(t)
    const exact = searchDiscs(discs, () => '', t)[0]
    onChange(exact && sameTag(discTag(exact), t) ? exact.id : '')
  }
  const note = query.isSuccess && !selected && !found.length ? 'Ningún disco entregado coincide.' : undefined
  return (
    <div className="relative">
      <Combobox
        label={label}
        listLabel={`Opciones de ${label}`}
        className="h-11 pl-9 pr-9 font-semibold"
        placeholder="Número de disco, ej. 252"
        text={selected && !text ? discTag(selected) : text}
        onText={type}
        items={found.slice(0, MAX_OPTIONS).map((d) => ({
          key: d.id,
          onPick: () => pick(d),
          content: (
            <span className="flex items-center gap-2">
              <b>{discTag(d)}</b>
              <span className="min-w-0 flex-1 truncate text-xs text-ink-3">{specsOf(d)}</span>
              {d.status === 'RETIRED' && <Badge tone="mute">Retirado</Badge>}
            </span>
          ),
        }))}
        note={found.length > MAX_OPTIONS ? `Hay ${found.length - MAX_OPTIONS} más: sigue escribiendo.` : note}
        error={query.isError ? errorMessage(query.error) : undefined}
        hint={selected && specsOf(selected)}
      />
      <Disc3 className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-3" />
      {selected && <CheckCircle2 className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-ok" />}
    </div>
  )
}
