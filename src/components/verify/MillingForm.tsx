import { Plus, Trash2 } from 'lucide-react'
import type { OrderLine } from '../../models/types'
import { Alert, Button, Field, Segmented, cx } from '../ui'
import { DiscPicker } from '../disc-picker'
import { today } from '../../domain/labels'
import { changeMode, type VerifyEntry, type VerifyMode } from '../../domain/verification'
import { QtyStepper } from './QtyStepper'

/** Paso 2: cómo se fresó, discos y cantidades, fecha real y observaciones. */
export function MillingForm({
  line,
  mode,
  setMode,
  entries,
  setEntries,
  knowDate,
  setKnowDate,
  milledAt,
  setMilledAt,
  notes,
  setNotes,
  duplicate,
  dupOk,
  setDupOk,
}: {
  line: OrderLine
  mode: VerifyMode
  setMode: (m: VerifyMode) => void
  entries: VerifyEntry[]
  setEntries: (e: VerifyEntry[]) => void
  knowDate: boolean
  setKnowDate: (v: boolean) => void
  milledAt: string
  setMilledAt: (v: string) => void
  notes: string
  setNotes: (v: string) => void
  duplicate: boolean
  dupOk: boolean
  setDupOk: (v: boolean) => void
}) {
  const setEntry = (k: number, p: Partial<VerifyEntry>) => setEntries(entries.map((e) => (e.key === k ? { ...e, ...p } : e)))
  return (
    <div className="card space-y-4 p-4 sm:p-5">
      <div>
        <p className="label">¿Cómo se fresó?</p>
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m)
            setEntries(changeMode(entries, m, Date.now()))
          }}
          options={[
            { value: 'uno', label: 'Un solo disco' },
            { value: 'varios', label: 'Varios discos' },
            { value: 'ninguno', label: 'Aún no fresado' },
          ]}
        />
      </div>
      {mode === 'ninguno' ? (
        <Alert tone="info" title="El procedimiento todavía no se ha fresado">
          No se registrará ningún fresado y el procedimiento seguirá pendiente de verificar. Puedes volver más tarde.
        </Alert>
      ) : (
        <div className="space-y-3">
          {entries.map((e, i) => (
            <div key={e.key} className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-2">{mode === 'varios' ? `Disco ${i + 1}` : 'Disco utilizado'}</span>
                {mode === 'varios' && entries.length > 1 && (
                  <button
                    onClick={() => setEntries(entries.filter((x) => x.key !== e.key))}
                    className="rounded-lg p-1.5 text-ink-3 hover:bg-bad-bg hover:text-bad"
                    aria-label="Quitar disco"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid gap-3 xl:grid-cols-[1fr_auto]">
                <DiscPicker value={e.disc} onChange={(d) => setEntry(e.key, { disc: d })} material={line.material} autoFocus={i === 0 && !e.disc} />
                <QtyStepper value={e.qty} onChange={(q) => setEntry(e.key, { qty: q })} />
              </div>
            </div>
          ))}
          {mode === 'varios' && (
            <Button icon={Plus} className="w-full" onClick={() => setEntries([...entries, { key: Date.now(), disc: '', qty: 0 }])}>
              Agregar otro disco
            </Button>
          )}
        </div>
      )}
      {mode !== 'ninguno' && (
        <div className="grid gap-3 xl:grid-cols-2">
          <Field label="Fecha real de fresado" hint="La fecha de registro se asigna automáticamente.">
            <div className="flex gap-2">
              <input type="date" className="input" disabled={!knowDate} value={milledAt} max={today()} onChange={(e) => setMilledAt(e.target.value)} />
              <button
                onClick={() => setKnowDate(!knowDate)}
                className={cx(
                  'shrink-0 rounded-xl border px-3 text-xs font-semibold',
                  !knowDate ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2',
                )}
              >
                No la sé
              </button>
            </div>
          </Field>
          <Field label="Observaciones">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </Field>
        </div>
      )}
      {duplicate && (
        <label className="flex items-start gap-2 rounded-xl bg-warn-bg p-3 text-sm text-warn">
          <input type="checkbox" checked={dupOk} onChange={(e) => setDupOk(e.target.checked)} className="check mt-0.5" />
          <span>Ya existe hoy un registro con el mismo disco y cantidad. Confirmo que es un fresado distinto y no un duplicado.</span>
        </label>
      )}
    </div>
  )
}
