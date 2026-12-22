// ===== Campo de texto con opciones que van saliendo al escribir =====
// Se elige con el mouse o con el teclado (flechas, Intro, Esc). Quien lo usa decide qué opciones hay y qué pasa al elegir.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { cx } from '../ui'

export interface ComboboxItem {
  key: string
  content: ReactNode
  onPick: () => void
}

export function Combobox({
  id,
  label,
  listLabel,
  text,
  onText,
  items,
  /** Línea al final de la lista (cuántas faltan, por qué no hay). */
  note,
  placeholder,
  className,
  error,
  hint,
}: {
  id?: string
  label: string
  listLabel: string
  text: string
  onText: (text: string) => void
  items: ComboboxItem[]
  note?: string
  placeholder?: string
  className?: string
  error?: string
  hint?: string
}) {
  const ownId = useId()
  const inputId = id ?? ownId
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const showList = open && (items.length > 0 || !!note)
  const optionId = (i: number) => `${inputId}-option-${i}`
  const activeId = showList && active >= 0 ? optionId(active) : undefined

  // En una lista larga, la opción marcada con las flechas queda siempre a la vista.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeId])

  // Al abrirse cerca del borde de un diálogo, se desplaza hasta que la lista se vea.
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (showList) listRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [showList, items.length])

  const pick = (item: ComboboxItem) => {
    setOpen(false)
    setActive(-1)
    item.onPick()
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const count = items.length
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      if (count) setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % count : i <= 0 ? count - 1 : i - 1))
    } else if (e.key === 'Enter' && showList && items[active]) {
      e.preventDefault()
      pick(items[active])
    } else if (e.key === 'Escape' && showList) {
      // Cierra solo la lista: el diálogo que la contiene también escucha Esc y se perdería lo escrito.
      e.nativeEvent.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <>
      <div className="relative">
        <input
          id={inputId}
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${inputId}-list`}
          aria-activedescendant={activeId}
          aria-invalid={!!error}
          autoComplete="off"
          className={cx('input', className)}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            onText(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {showList && (
          <div
            ref={listRef}
            // El clic no le quita el foco al campo: si no, la lista se cerraría antes de elegir.
            onMouseDown={(e) => e.preventDefault()}
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop"
          >
            {items.length > 0 && (
              <div id={`${inputId}-list`} role="listbox" aria-label={listLabel}>
                {items.map((item, i) => (
                  <div
                    key={item.key}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    onClick={() => pick(item)}
                    className={cx('cursor-pointer rounded-lg px-2.5 py-2 text-sm', i === active ? 'bg-brand-50' : 'hover:bg-canvas')}
                  >
                    {item.content}
                  </div>
                ))}
              </div>
            )}
            {note && <p className="px-2.5 py-1.5 text-xs text-ink-3">{note}</p>}
          </div>
        )}
      </div>
      <span aria-live="polite">
        {error ? (
          <span className="mt-1 flex items-center gap-1 text-xs text-bad">
            <AlertCircle className="h-3.5 w-3.5" />
            {error}
          </span>
        ) : hint ? (
          <span className="mt-1 block text-xs text-ink-3">{hint}</span>
        ) : null}
      </span>
    </>
  )
}
