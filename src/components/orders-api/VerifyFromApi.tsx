// ===== «Verificar fresados»: con qué discos se fresó un trabajo de la orden =====
// Los pasos del prototipo: elegir el trabajo, discos y piezas, resumen y confirmar. El trabajo elegido va en la dirección.
import { useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronRight, Disc3, Layers, Lock, ScanLine } from 'lucide-react'
import { go } from '../../store/store'
import { Alert, BackButton, Badge, Button, Field, Segmented, Stepper, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { changeMode, verificationResult, type VerifyEntry, type VerifyMode } from '../../domain/verification'
import {
  differenceText,
  discTag,
  entriesError,
  isVerifiable,
  LINE_STATUS_LABEL,
  LINE_STATUS_TONE,
  ORDER_VERIFICATION_LABEL,
  ORDER_VERIFICATION_TONE,
  suggestedPieces,
  totalPieces,
  verifyPath,
} from '../../domain/verificationApi'
import { useOrderQuery, type OrderApi } from '../../services/queries/orders'
import {
  useVerificationsQuery,
  useVerificationStatusQuery,
  useVerifyMilling,
  type LineAssessmentApi,
  type VerificationApi,
  type VerificationStatusApi,
} from '../../services/queries/verification'
import { DiscRows, nextKey } from './DiscRows'
import { useDiscCatalog } from './DiscPickerFromApi'

const STEPS = ['Orden', 'Trabajo', 'Discos y piezas', 'Resumen']
const MAX_NOTES = 500

export function VerifyFromApi({ orderId, lineId }: { orderId: string; lineId?: string }) {
  const order = useOrderQuery(orderId)
  return (
    <div className="mx-auto max-w-5xl anim-in pb-20 md:pb-0">
      <QueryState query={order} isEmpty={() => false} loadingLabel="Cargando la orden…">
        {(o) => <Flow o={o} lineId={lineId} />}
      </QueryState>
    </div>
  )
}

function Flow({ o, lineId }: { o: OrderApi; lineId?: string }) {
  const status = useVerificationStatusQuery(o.id)
  const [saved, setSaved] = useState<VerificationApi[] | null>(null)
  const [review, setReview] = useState(false)
  const line = status.data?.lines.find((l) => l.procedureId === lineId && isVerifiable(l.status))
  const open = (procedureId?: string) => {
    setSaved(null)
    setReview(false)
    go(verifyPath(o.id, procedureId))
  }
  return (
    <>
      <BackButton onClick={() => go('/ordenes/' + o.id)}>Orden {o.number}</BackButton>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            <ScanLine className="h-6 w-6 text-brand" />
            Verificar fresados
          </h1>
          <p className="text-sm text-ink-2">
            Orden <b className="text-ink">{o.number}</b> · {o.client}
          </p>
        </div>
        <Stepper steps={STEPS} current={saved ? 4 : !line ? 1 : review ? 3 : 2} />
      </div>
      <QueryState query={status} isEmpty={() => false} loadingLabel="Cargando los trabajos…">
        {(s) =>
          saved && line ? (
            <Done o={o} status={s} line={line} saved={saved} onNext={open} />
          ) : line ? (
            <Milling key={line.procedureId} o={o} line={line} review={review} setReview={setReview} onChange={() => open()} onSaved={setSaved} />
          ) : (
            <Works o={o} lines={s.lines} onPick={open} />
          )
        }
      </QueryState>
    </>
  )
}

/** Paso 1: los trabajos de la orden; los que no se pueden verificar dicen por qué. */
function Works({ o, lines, onPick }: { o: OrderApi; lines: LineAssessmentApi[]; onPick: (procedureId: string) => void }) {
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-semibold text-ink-2">Elige el trabajo que vas a verificar</p>
      {lines.map((l) => {
        const ok = isVerifiable(l.status)
        const Icon = l.status === 'VERIFIED' ? Check : ok ? Layers : Lock
        const teeth = o.procedures.find((p) => p.id === l.procedureId)?.teeth
        return (
          <button
            key={l.procedureId}
            type="button"
            disabled={!ok}
            onClick={() => onPick(l.procedureId)}
            className={cx(
              'card flex w-full items-center gap-4 p-4 text-left transition',
              ok ? 'hover:border-brand hover:shadow-pop' : 'cursor-not-allowed opacity-60',
            )}
          >
            <span
              className={cx(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                l.status === 'VERIFIED' ? 'bg-ok-bg text-ok' : ok ? 'bg-brand-50 text-brand' : 'bg-mute-bg text-mute',
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {l.workType}
                {teeth && <span className="font-normal text-ink-3"> · dientes {teeth}</span>}
              </span>
              <span className="mt-0.5 block text-xs text-ink-2">
                {ok
                  ? `Autorizadas ${l.requested} · fresadas ${l.valid} · ${differenceText(l.difference).toLowerCase()}`
                  : l.status === 'REJECTED'
                    ? 'Trabajo rechazado'
                    : 'Espera la respuesta de su cotización'}
              </span>
            </span>
            <Badge tone={LINE_STATUS_TONE[l.status]}>{LINE_STATUS_LABEL[l.status]}</Badge>
            {ok && <ChevronRight className="h-5 w-5 shrink-0 text-ink-3" />}
          </button>
        )
      })}
    </div>
  )
}

/** Pasos 2 y 3: discos, piezas y fecha; luego el resumen, que se confirma. */
function Milling({
  o,
  line,
  review,
  setReview,
  onChange,
  onSaved,
}: {
  o: OrderApi
  line: LineAssessmentApi
  review: boolean
  setReview: (v: boolean) => void
  onChange: () => void
  onSaved: (v: VerificationApi[]) => void
}) {
  const [mode, setMode] = useState<VerifyMode>('uno')
  const [entries, setEntries] = useState<VerifyEntry[]>([{ key: 1, disc: '', qty: suggestedPieces(line) }])
  const [knowDate, setKnowDate] = useState(true)
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const { byId, specsOf } = useDiscCatalog()
  const mutation = useVerifyMilling()
  const active = (useVerificationsQuery(o.id).data ?? []).filter((v) => v.procedureId === line.procedureId && v.revertedAt === null)
  const work = o.procedures.find((p) => p.id === line.procedureId)
  const pieces = mode === 'ninguno' ? 0 : totalPieces(entries)
  const difference = line.valid + pieces - line.requested
  const result = verificationResult(mode, difference)
  const dateError = knowDate && (!date || date > today()) ? 'Escribe el día en que se fresó, hasta hoy, o marca «No la sé».' : null
  const error =
    entriesError(
      entries,
      active.map((v) => v.discId),
    ) ?? dateError
  const save = () =>
    mutation.mutate(
      {
        orderId: o.id,
        procedureId: line.procedureId,
        entries: entries.map((e) => ({ discId: e.disc, pieces: e.qty })),
        milledOn: knowDate ? date : null,
        notes,
      },
      { onSuccess: onSaved },
    )
  return (
    // minmax(0, …): sin él, la referencia larga de un disco ensancha la columna y en el celular descuadra los botones fijos.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
            <Layers className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{line.workType}</p>
            <p className="text-xs text-ink-3">
              Autorizadas {line.requested}
              {work?.teeth && ` · dientes ${work.teeth}`}
              {work?.color && ` · color ${work.color}`}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onChange}>
            Cambiar
          </Button>
        </div>
        {active.length > 0 && (
          <div className="card p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-3">Registros anteriores (se conservan)</p>
            <p className="text-sm">{active.map((v) => `${discTag(byId.get(v.discId))} · ${v.pieces} pieza(s)`).join(' — ')}</p>
          </div>
        )}
        {review ? (
          <div className="card space-y-3 p-4 sm:p-5">
            <p className="font-semibold">Resumen de la verificación</p>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {entries.map((e) => {
                const d = byId.get(e.disc)
                return (
                  <li key={e.key} className="flex items-center gap-3 px-3 py-2.5">
                    <Disc3 className="h-4 w-4 shrink-0 text-brand" />
                    <span className="font-semibold">{discTag(d)}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-ink-3">{d && specsOf(d)}</span>
                    <span className="font-semibold">{e.qty} pieza(s)</span>
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-ink-2">
              Fecha de fresado: <b>{knowDate ? fdate(date) : 'no registrada'}</b>
              {notes.trim() && ` · Observaciones: ${notes.trim()}`}
            </p>
          </div>
        ) : (
          <div className="card space-y-4 p-4 sm:p-5">
            <div>
              <p className="label">¿Cómo se fresó?</p>
              <Segmented
                value={mode}
                onChange={(m) => (setMode(m), setEntries(changeMode(entries, m, nextKey(entries))))}
                options={[
                  { value: 'uno', label: 'Un solo disco' },
                  { value: 'varios', label: 'Varios discos' },
                  { value: 'ninguno', label: 'Aún no fresado' },
                ]}
              />
            </div>
            {mode === 'ninguno' ? (
              <Alert tone="info" title="El trabajo todavía no se ha fresado">
                No se registra nada y el trabajo sigue pendiente de verificar. Puedes volver más tarde.
              </Alert>
            ) : (
              <>
                <DiscRows entries={entries} onChange={setEntries} many={mode === 'varios'} />
                <div className="grid gap-3 xl:grid-cols-2">
                  <Field label="Fecha real de fresado" error={dateError ?? undefined} hint="La fecha de registro se pone sola.">
                    <div className="flex gap-2">
                      <input
                        type="date"
                        aria-label="Fecha real de fresado"
                        className="input"
                        disabled={!knowDate}
                        value={date}
                        max={today()}
                        onChange={(e) => setDate(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-pressed={!knowDate}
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
                    <input
                      aria-label="Observaciones"
                      className="input"
                      maxLength={MAX_NOTES}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Opcional"
                    />
                  </Field>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-3">Cálculo automático</p>
          <dl className="space-y-1.5 text-sm">
            {[
              ['Autorizadas', line.requested],
              ['Registradas antes', line.valid],
              ['Esta verificación', pieces],
              ['Fresadas (válidas)', line.valid + pieces],
              ['Diferencia', differenceText(difference)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-ink-2">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className={cx('mt-3 rounded-xl px-3 py-2.5 text-sm font-semibold', RESULT_TONE[result.tone])}>{result.text}</p>
        </div>
        {mutation.isError && (
          <div className="mt-3">
            <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
          </div>
        )}
        {/* En el celular los botones quedan fijos abajo, a la mano. */}
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur md:static md:mt-3 md:border-0 md:bg-transparent md:p-0">
          {mode === 'ninguno' ? (
            <Button variant="primary" size="lg" className="w-full" onClick={() => go('/ordenes/' + o.id)}>
              Dejar pendiente
            </Button>
          ) : review ? (
            <div className="flex gap-2">
              <Button size="lg" onClick={() => setReview(false)}>
                Atrás
              </Button>
              <Button variant="primary" size="lg" className="flex-1" icon={Check} loading={mutation.isPending} disabled={mutation.isPending} onClick={save}>
                Confirmar registro
              </Button>
            </div>
          ) : (
            <>
              <Button variant="primary" size="lg" className="w-full" disabled={error !== null} onClick={() => setReview(true)}>
                Ver resumen <ChevronRight className="h-4 w-4" />
              </Button>
              {error && <p className="mt-1.5 text-center text-xs text-ink-3">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const RESULT_TONE = { info: 'bg-info-bg text-info', ok: 'bg-ok-bg text-ok', bad: 'bg-bad-bg text-bad' }

/** Cómo quedó el trabajo y la orden, y qué sigue. */
function Done({
  o,
  status,
  line,
  saved,
  onNext,
}: {
  o: OrderApi
  status: VerificationStatusApi
  line: LineAssessmentApi
  saved: VerificationApi[]
  onNext: (procedureId: string) => void
}) {
  const complete = line.status === 'VERIFIED'
  const Icon = complete ? CheckCircle2 : AlertTriangle
  return (
    <div className="mx-auto max-w-lg py-6 text-center anim-in">
      <span className={cx('mx-auto flex h-16 w-16 items-center justify-center rounded-full', complete ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
        <Icon className="h-9 w-9" />
      </span>
      <h2 className="mt-4 text-xl font-semibold">{complete ? 'Trabajo verificado' : 'Verificación registrada con discrepancia'}</h2>
      <p className="mt-1 text-sm text-ink-2">
        {line.workType}: {line.valid} de {line.requested} pieza(s) · {differenceText(line.difference)}
      </p>
      <p className="mt-4 flex items-center justify-center gap-2 text-sm text-ink-2">
        Orden {o.number}: <Badge tone={ORDER_VERIFICATION_TONE[status.status]}>{ORDER_VERIFICATION_LABEL[status.status]}</Badge>
      </p>
      {saved.some((v) => v.areaWarning) && (
        <div className="mt-4 text-left">
          <Alert tone="warn">Se usó un disco de otra área. Quedó registrado; no hay que hacer nada más si es correcto.</Alert>
        </div>
      )}
      <div className="mt-6 space-y-2">
        {status.lines
          .filter((l) => l.status === 'PENDING')
          .map((l) => (
            <Button key={l.procedureId} variant="primary" size="lg" className="w-full" onClick={() => onNext(l.procedureId)}>
              Verificar {l.workType} ({l.requested})
            </Button>
          ))}
        <Button size="lg" className="w-full" onClick={() => go(`/ordenes/${o.id}?tab=verificacion`)}>
          Volver a la orden
        </Button>
      </div>
    </div>
  )
}
