import { useState } from 'react'
import { useApp } from '../../store/store'
import { Button, cx } from '../ui'
import { referenceFull } from '../../domain/inventory'
import { discsWithoutNumber } from '../../domain/discPicker'

/** Asigna el número tecleado a una unidad entregada que aún no lo tiene (caso típico: Edgar ya marcó el disco). */
export function AssignInline({ number, onCancel, onDone }: { number: string; onCancel: () => void; onDone: (id: string) => void }) {
  const { s, act, toast } = useApp()
  const list = discsWithoutNumber(s)
  const [pick, setPick] = useState(list.length === 1 ? list[0].id : '')
  const [err, setErr] = useState('')
  return (
    <div className="mt-3 rounded-xl border border-brand/30 bg-brand-50/40 p-3 anim-in">
      <p className="mb-2 text-sm font-semibold text-brand">Asignar el número {number}</p>
      <div className="space-y-1.5">
        {list.map((d) => (
          <label
            key={d.id}
            className={cx(
              'flex cursor-pointer items-center gap-2.5 rounded-lg border bg-surface px-3 py-2 text-sm',
              pick === d.id ? 'border-brand' : 'border-line',
            )}
          >
            <input type="radio" name="assign" aria-label={`Disco ${referenceFull(s, d.reference)}`} checked={pick === d.id} onChange={() => setPick(d.id)} />
            <span className="flex-1">
              <b>{referenceFull(s, d.reference)}</b>
              <span className="block text-xs text-ink-3">
                Entregado {d.deliveredAt ? d.deliveredAt.slice(0, 10) : '—'} a {d.deliveredTo ?? '—'}
              </span>
            </span>
          </label>
        ))}
      </div>
      {err && <p className="mt-2 text-xs text-bad">{err}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          size="sm"
          variant="primary"
          disabled={!pick}
          onClick={() => {
            const r = act.assignNumber(pick, number)
            if (r.error) return setErr(r.error)
            toast({ tone: 'ok', title: `Número ${number} asignado`, body: 'El disco ya puede usarse en las verificaciones.' })
            onDone(pick)
          }}
        >
          Asignar número
        </Button>
      </div>
    </div>
  )
}
