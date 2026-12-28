// ===== Buscador de cliente: Camila escribe, le van saliendo las opciones y elige =====
// Si el cliente no existe se agrega ahí mismo, sin salir de la orden.
import { useId, useState } from 'react'
import { CheckCircle2, Plus, Search } from 'lucide-react'
import { Combobox, type ComboboxItem } from '../combobox'
import { errorMessage } from '../QueryState'
import { clientSummary, filterClients, type ClientApi } from '../../domain/clientsApi'
import { useClientsQuery } from '../../services/queries/clients'
import { ClientForm } from './ClientForm'

/** Opciones a la vez: con más, es más rápido seguir escribiendo que recorrer la lista. */
const MAX_OPTIONS = 8

export function ClientPicker({ value, onChange, error }: { value: string; onChange: (id: string) => void; error?: string }) {
  const id = useId()
  const query = useClientsQuery()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const typed = q.trim()
  const selected = query.data?.find((c) => c.id === value)
  const found = selected ? [] : filterClients(query.data ?? [], q, true)
  const more = found.length - MAX_OPTIONS
  const pick = (c: ClientApi) => {
    setQ(c.name)
    onChange(c.id)
  }
  const items: ComboboxItem[] = found.slice(0, MAX_OPTIONS).map((c) => ({
    key: c.id,
    onPick: () => pick(c),
    content: (
      <>
        <span className="block font-semibold">{c.name}</span>
        <span className="block text-xs text-ink-3">{clientSummary(c)}</span>
      </>
    ),
  }))
  // «Agregar» es la última opción de la lista, también para el teclado.
  if (typed && query.isSuccess && !selected)
    items.push({
      key: 'add',
      onPick: () => setAdding(true),
      content: (
        <span className="flex items-center gap-2 font-semibold text-brand">
          <Plus className="h-4 w-4 shrink-0" />
          Agregar «{typed}» como cliente nuevo
        </span>
      ),
    })

  return (
    <div>
      <label htmlFor={id} className="label">
        Cliente<span className="text-bad"> *</span>
      </label>
      <div className="relative">
        <Combobox
          id={id}
          label="Cliente"
          listLabel="Clientes"
          className="pl-9 pr-9"
          placeholder="Escribe el nombre o la dirección"
          text={q}
          onText={(text) => {
            setQ(text)
            setAdding(false)
            if (value) onChange('')
          }}
          items={items}
          note={more > 0 ? `Hay ${more} más: sigue escribiendo para encontrarlo.` : undefined}
          error={query.isError ? errorMessage(query.error) : error}
          hint={selected && clientSummary(selected)}
        />
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-3" />
        {selected && <CheckCircle2 className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-ok" />}
      </div>
      {adding && (
        <div className="mt-2 rounded-xl border border-line p-3">
          <p className="mb-3 text-sm font-semibold">Cliente nuevo</p>
          <ClientForm
            name={typed}
            submitLabel="Agregar cliente"
            onCancel={() => setAdding(false)}
            onSaved={(c) => {
              setAdding(false)
              pick(c)
            }}
          />
        </div>
      )}
    </div>
  )
}
