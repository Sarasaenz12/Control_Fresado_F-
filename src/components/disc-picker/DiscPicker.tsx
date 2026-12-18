// ===== Selector de disco con autocompletado, asignación de número y creación rápida en línea =====
// Usa los mismos discos del inventario: el valor es el identificador interno estable; se busca por número de fresado.
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Disc3, Hash, Plus } from 'lucide-react'
import type { Disc } from '../../models/types'
import { useApp } from '../../store/store'
import { cx } from '../ui'
import { focusOnMount } from '../focus'
import { DiscSpecs, DiscStatusBadge } from '../domain'
import { NUMBER_RE, findDisc, normalizeNumber } from '../../domain/inventory'
import { discMatches, discsWithoutNumber } from '../../domain/discPicker'
import { AssignInline } from './AssignInline'
import { DiscOption } from './DiscOption'
import { QuickDiscForm } from './QuickDiscForm'

/** Selector de disco con autocompletado por número; si el número no existe, permite asignarlo o registrarlo. */
export function DiscPicker({
  value,
  onChange,
  material,
  autoFocus,
  placeholder,
}: {
  value: string
  onChange: (id: string) => void
  material?: string
  autoFocus?: boolean
  placeholder?: string
}) {
  const { s } = useApp()
  const selected = s.discs.find((d) => d.id === value)
  const [q, setQ] = useState(selected?.number ?? selected?.id ?? value)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<null | 'crear' | 'asignar'>(null)
  useEffect(() => {
    const d = s.discs.find((x) => x.id === value)
    setQ(d ? (d.number ?? d.id) : value)
  }, [value]) // eslint-disable-line
  const typed = normalizeNumber(q)
  const disc = typed ? findDisc(s, typed) : undefined
  const exists = !!disc && disc.status !== 'disponible'
  const matches = useMemo(() => discMatches(s, q, material), [q, s, material])
  const pendingNumber = discsWithoutNumber(s)
  const canBeNumber = typed && NUMBER_RE.test(typed) && !disc

  const commit = (d?: Disc) => {
    if (d && d.status !== 'disponible') {
      setQ(d.number ?? d.id)
      onChange(d.id)
    } else onChange('')
    setOpen(false)
  }

  return (
    <div className="relative">
      <div className="relative">
        <Disc3 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          ref={autoFocus ? focusOnMount : undefined}
          value={q}
          placeholder={placeholder ?? 'Número de disco, ej. 252'}
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setMode(null)
            const d = findDisc(s, normalizeNumber(e.target.value))
            onChange(d && d.status !== 'disponible' ? d.id : '')
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit(disc)
            }
          }}
          className={cx('input h-11 pl-9 font-semibold uppercase tracking-wide', exists && 'border-ok/60 bg-ok-bg/30')}
          aria-label="Número de disco"
        />
        {exists && <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ok" />}
      </div>
      {open && !exists && (matches.length > 0 || canBeNumber) && (
        <div role="listbox" className="absolute left-0 right-0 top-12 z-30 max-h-80 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop">
          {matches.map((d) => (
            <DiscOption key={d.id} d={d} material={material} onPick={() => commit(d)} />
          ))}
          {canBeNumber && (
            <>
              {pendingNumber.length > 0 && (
                <button
                  type="button"
                  onMouseDown={() => {
                    setMode('asignar')
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-brand hover:bg-brand-50"
                >
                  <Hash className="h-4 w-4" />
                  Asignar «{typed}» a un disco entregado sin número ({pendingNumber.length})
                </button>
              )}
              <button
                type="button"
                onMouseDown={() => {
                  setMode('crear')
                  setOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-ink-2 hover:bg-canvas"
              >
                <Plus className="h-4 w-4" />
                Registrar «{typed}» como disco sin ingreso documentado
              </button>
            </>
          )}
        </div>
      )}
      {exists && (
        <div className="mt-2 flex flex-wrap items-center gap-2 anim-in">
          {disc!.status !== 'en_uso' && <DiscStatusBadge s={disc!.status} />}
          <DiscSpecs s={s} d={disc!} compact />
        </div>
      )}
      {disc && disc.status === 'disponible' && (
        <p className="mt-1.5 text-xs text-bad">Ese disco sigue en el inventario disponible. Registra primero su entrega en Inventario.</p>
      )}
      {!disc && typed && !open && !mode && (
        <p className="mt-1.5 text-xs text-warn">
          El disco {typed} no existe.{' '}
          {canBeNumber && pendingNumber.length > 0 && (
            <>
              <button type="button" className="font-semibold underline" onClick={() => setMode('asignar')}>
                Asignarlo a un disco entregado
              </button>{' '}
              o{' '}
            </>
          )}
          <button type="button" className="font-semibold underline" onClick={() => setMode('crear')}>
            registrarlo ahora
          </button>
        </p>
      )}
      {mode === 'asignar' && (
        <AssignInline
          number={typed}
          onCancel={() => setMode(null)}
          onDone={(id) => {
            setMode(null)
            setQ(typed)
            onChange(id)
          }}
        />
      )}
      {mode === 'crear' && (
        <QuickDiscForm
          id={typed}
          material={material}
          onCancel={() => setMode(null)}
          onCreated={(id) => {
            setMode(null)
            setQ(typed)
            onChange(id)
          }}
        />
      )}
    </div>
  )
}
