import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { go } from '../store/store'
import { focusOnMount } from '../components/focus'

export interface SearchBoxProps {
  autoFocus?: boolean
  onPick?: () => void
}

/** Letras desde las que se busca. */
const MIN_LETTERS = 2

/** Campo de la búsqueda global (Ctrl K) con su panel; `results` dibuja lo encontrado y llama `pick` con la dirección. */
export function SearchBox({
  autoFocus,
  onPick,
  placeholder,
  results,
}: SearchBoxProps & { placeholder: string; results: (q: string, pick: (to: string) => void) => ReactNode }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        ref.current?.querySelector('input')?.focus()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const pick = (to: string) => {
    go(to)
    setQ('')
    setOpen(false)
    onPick?.()
  }
  return (
    <div ref={ref} className="relative max-w-xl">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
      <input
        ref={autoFocus ? focusOnMount : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className="input h-11 rounded-2xl border-transparent bg-surface pl-10 shadow-card"
        aria-label="Búsqueda global"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line px-1.5 text-[10px] text-ink-3 lg:block">
        Ctrl K
      </kbd>
      {open && q.trim().length >= MIN_LETTERS && (
        <div className="absolute left-0 right-0 top-12 z-30 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in">
          {results(q, pick)}
        </div>
      )}
    </div>
  )
}

/** Título de un grupo de resultados. */
export const SearchGroup = ({ children }: { children: ReactNode }) => (
  <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">{children}</p>
)

export const NoResults = ({ q }: { q: string }) => <p className="px-3 py-6 text-center text-sm text-ink-3">Sin resultados para «{q}»</p>
