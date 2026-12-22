// ===== Buscador de cliente: Camila escribe, le van saliendo las opciones y elige =====
// Si el cliente no existe se agrega ahí mismo, sin salir de la orden. Combobox con teclado (flechas, Intro, Esc).
import { useId, useState } from 'react'
import { AlertCircle, CheckCircle2, Plus, Search } from 'lucide-react'
import { cx } from '../ui'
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
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [adding, setAdding] = useState(false)
  const typed = q.trim()
  const selected = query.data?.find((c) => c.id === value)
  const found = filterClients(query.data ?? [], q, true)
  const matches = found.slice(0, MAX_OPTIONS)
  const more = found.length - matches.length
  const pick = (c: ClientApi) => {
    setQ(c.name)
    setOpen(false)
    onChange(c.id)
  }
  const add = () => {
    setOpen(false)
    setAdding(true)
  }
  // «Agregar» es la última opción de la lista, también para el teclado.
  const canAdd = typed.length > 0 && query.isSuccess
  const count = matches.length + (canAdd ? 1 : 0)
  const showList = open && !selected && count > 0
  const optionId = (i: number) => `${id}-option-${i}`
  const optionClass = (i: number) => cx('cursor-pointer rounded-lg px-2.5 py-2 text-sm', i === active ? 'bg-brand-50' : 'hover:bg-canvas')

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      if (count) setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % count : i <= 0 ? count - 1 : i - 1))
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault()
      if (matches[active]) pick(matches[active])
      else add()
    } else if (e.key === 'Escape' && showList) {
      // Cierra solo la lista: el diálogo de la orden también escucha Esc y se perdería lo escrito.
      e.nativeEvent.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div>
      <label htmlFor={id} className="label">
        Cliente<span className="text-bad"> *</span>
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          id={id}
          role="combobox"
          aria-label="Cliente"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          aria-invalid={!!error}
          autoComplete="off"
          className="input pl-9 pr-9"
          placeholder="Escribe el nombre o la clínica"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setActive(-1)
            setAdding(false)
            if (value) onChange('')
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {selected && <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ok" />}
        {showList && (
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label="Clientes"
            // El clic no le quita el foco al campo: si no, la lista se cerraría antes de elegir.
            onMouseDown={(e) => e.preventDefault()}
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop"
          >
            {matches.map((c, i) => (
              <div key={c.id} id={optionId(i)} role="option" aria-selected={i === active} tabIndex={-1} onClick={() => pick(c)} className={optionClass(i)}>
                <span className="block font-semibold">{c.name}</span>
                <span className="block text-xs text-ink-3">{clientSummary(c)}</span>
              </div>
            ))}
            {more > 0 && <p className="px-2.5 py-1.5 text-xs text-ink-3">Hay {more} más: sigue escribiendo para encontrarlo.</p>}
            {canAdd && (
              <div
                id={optionId(matches.length)}
                role="option"
                aria-selected={active === matches.length}
                tabIndex={-1}
                onClick={add}
                className={cx(optionClass(matches.length), 'flex items-center gap-2 font-semibold text-brand')}
              >
                <Plus className="h-4 w-4 shrink-0" />
                Agregar «{typed}» como cliente nuevo
              </div>
            )}
          </div>
        )}
      </div>
      <span aria-live="polite">
        {query.isError || error ? (
          <span className="mt-1 flex items-center gap-1 text-xs text-bad">
            <AlertCircle className="h-3.5 w-3.5" />
            {query.isError ? errorMessage(query.error) : error}
          </span>
        ) : selected ? (
          <span className="mt-1 block text-xs text-ink-3">{clientSummary(selected)}</span>
        ) : null}
      </span>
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
