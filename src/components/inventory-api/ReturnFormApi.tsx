// ===== Registrar la devolución de un disco contra el servidor =====
// Fecha final obligatoria y la elección de Camila (P4): agotado → retirado; reutilizable → vuelve a disponible.
import { useState } from 'react'
import { Disc3, Search, Undo2 } from 'lucide-react'
import { Alert, Button, Field, Modal, Spinner } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { today } from '../../domain/labels'
import { matchesDisc, RETURN_OUTCOME_LABEL, returnErrors, type ReturnOutcome } from '../../domain/returnDraft'
import { useDiscsQuery, useReturnDisc, type DiscApi, type ReturnResult } from '../../services/queries/discs'

interface Props {
  open: boolean
  onClose: () => void
  onDone: (r: ReturnResult) => void
  /** Disco ya elegido (desde su fila); sin él, primero se busca entre los que están en uso. */
  disc?: DiscApi
}

const OUTCOME_HINT: Record<ReturnOutcome, string> = {
  EXHAUSTED: 'Se terminó: pasa a retirados y no vuelve a existencias.',
  REUSABLE: 'Aún sirve: vuelve a disponibles con el mismo número.',
}

/** El formulario se monta de nuevo cada vez que se abre, así arranca siempre limpio. */
export function ReturnFormApi(props: Props) {
  return props.open ? <ReturnForm {...props} /> : null
}

function ReturnForm({ onClose, onDone, disc: initial }: Props) {
  const [disc, setDisc] = useState<DiscApi | undefined>(initial)
  return (
    <Modal open onClose={onClose} title="Registrar devolución" subtitle="El disco vuelve de fresado con su fecha final de uso" size="lg">
      {disc ? (
        <ReturnStep disc={disc} onChange={initial ? undefined : () => setDisc(undefined)} onClose={onClose} onDone={onDone} />
      ) : (
        <PickInUse onPick={setDisc} />
      )}
    </Modal>
  )
}

/** Paso 1: buscar el disco entre los que están en uso. */
function PickInUse({ onPick }: { onPick: (d: DiscApi) => void }) {
  const query = useDiscsQuery({ status: 'IN_USE' })
  const [q, setQ] = useState('')
  if (query.isPending) return <Spinner label="Cargando discos en utilización…" />
  if (query.isError) return <Alert tone="bad">{errorMessage(query.error)}</Alert>
  const shown = query.data.filter((d) => matchesDisc(d, q))
  return (
    <div>
      <span className="label">Disco en utilización</span>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input ref={focusOnMount} className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej.: #228" aria-label="Buscar disco" />
      </div>
      <div className="mt-2 max-h-[45vh] space-y-1.5 overflow-y-auto">
        {shown.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onPick(d)}
            className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand"
          >
            <Disc3 className="h-5 w-5 text-brand" />
            <b className="text-sm">{d.number}</b>
            <span className="text-xs text-ink-3">{d.reference}</span>
          </button>
        ))}
        {!shown.length && (
          <p className="py-4 text-center text-sm text-ink-3">{q ? `Ningún disco en uso coincide con «${q}».` : 'No hay discos en utilización.'}</p>
        )}
      </div>
    </div>
  )
}

/** Paso 2: fecha final y qué pasa con el disco. */
function ReturnStep({ disc, onChange, onClose, onDone }: { disc: DiscApi; onChange?: () => void } & Pick<Props, 'onClose' | 'onDone'>) {
  const [endDate, setEndDate] = useState(today())
  const [outcome, setOutcome] = useState<ReturnOutcome | ''>('')
  const [tried, setTried] = useState(false)
  const ret = useReturnDisc()
  const errors = tried ? returnErrors({ endDate, outcome }, today()) : {}

  const save = () => {
    setTried(true)
    if (!outcome || Object.keys(returnErrors({ endDate, outcome }, today())).length) return
    ret.mutate({ discId: disc.id, endDate, outcome }, { onSuccess: onDone })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
        <Disc3 className="h-5 w-5 text-brand" />
        <span className="min-w-0 flex-1">
          <b className="text-sm">Disco {disc.number}</b>
          <span className="block text-xs text-ink-3">{disc.reference}</span>
        </span>
        {onChange && (
          <Button size="sm" variant="ghost" onClick={onChange}>
            Cambiar
          </Button>
        )}
      </div>
      <Field label="Fecha final de uso" required error={errors.endDate} className="sm:w-56">
        <input type="date" className="input" value={endDate} max={today()} onChange={(e) => setEndDate(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="label">
          ¿Qué pasa con el disco? <span className="text-bad">*</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Resultado de la devolución">
          {(Object.keys(RETURN_OUTCOME_LABEL) as ReturnOutcome[]).map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={outcome === o}
              onClick={() => setOutcome(o)}
              className={`rounded-xl border p-3 text-left ${outcome === o ? 'border-brand bg-brand/10' : 'border-line'}`}
            >
              <b className="block text-sm">{RETURN_OUTCOME_LABEL[o]}</b>
              <span className="text-xs text-ink-3">{OUTCOME_HINT[o]}</span>
            </button>
          ))}
        </div>
        {errors.outcome && <p className="mt-1 text-xs text-bad">{errors.outcome}</p>}
      </fieldset>
      {ret.isError && <Alert tone="bad">{errorMessage(ret.error)}</Alert>}
      <div className="flex justify-end gap-2 border-t border-line pt-3">
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="primary" icon={Undo2} onClick={save} loading={ret.isPending} disabled={ret.isPending}>
          {ret.isPending ? 'Registrando…' : 'Registrar devolución'}
        </Button>
      </div>
    </div>
  )
}
