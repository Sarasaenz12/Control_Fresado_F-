// ===== Entregar un disco a fresado contra el servidor =====
// Camila elige la referencia, el disco disponible y quién lo recibe. Si el disco aún no tiene número, se le asigna
// en la misma confirmación (siguiente consecutivo de la serie sugerido), antes de entregarlo.
import { useState } from 'react'
import { Disc3, PackageMinus, Search } from 'lucide-react'
import { Alert, Button, Field, Modal, Select, Spinner } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { activeTechnicians, defaultSeries, deliveryErrors, discChoices, formatDiscNumber, SERIES_LABEL, type DiscSeries } from '../../domain/deliveryDraft'
import { useStockQuery, type StockRow } from '../../services/queries/inventory'
import { useDeliverDisc, useDiscsQuery, useNextNumberQuery, type DeliveryResult } from '../../services/queries/discs'
import { useUsersQuery } from '../../services/queries/users'

interface Props {
  open: boolean
  onClose: () => void
  /** Entrega registrada en el servidor. */
  onDone: (r: DeliveryResult) => void
  initialRef?: string
}

/** El formulario se monta de nuevo cada vez que se abre, así arranca siempre limpio. */
export function DeliverFormApi(props: Props) {
  return props.open ? <DeliverForm {...props} /> : null
}

function DeliverForm({ onClose, onDone, initialRef }: Props) {
  const stock = useStockQuery()
  const [refId, setRefId] = useState(initialRef ?? '')
  const row = stock.data?.find((r) => r.referenceId === refId)
  return (
    <Modal open onClose={onClose} title="Entregar disco" subtitle="Camila asigna el número y entrega el disco a fresado" size="lg">
      {stock.isPending ? (
        <Spinner label="Cargando existencias…" />
      ) : stock.isError ? (
        <Alert tone="bad">{errorMessage(stock.error)}</Alert>
      ) : row ? (
        <DiscStep row={row} onChangeRef={() => setRefId('')} onClose={onClose} onDone={onDone} />
      ) : (
        <ReferenceStep rows={stock.data} onPick={setRefId} />
      )}
    </Modal>
  )
}

/** Paso 1: la referencia, con sus disponibles. */
function ReferenceStep({ rows, onPick }: { rows: StockRow[]; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const shown = rows
    .filter((r) => r.available > 0 && (!t || `${r.name} ${r.material} ${r.brand}`.toLowerCase().includes(t)))
    .sort((a, b) => b.available - a.available || a.name.localeCompare(b.name))
  return (
    <div>
      <span className="label">Referencia</span>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          ref={focusOnMount}
          className="input pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ej.: 98×18 A2"
          aria-label="Buscar referencia"
        />
      </div>
      <div className="mt-2 max-h-[45vh] space-y-1.5 overflow-y-auto">
        {shown.map((r) => (
          <button
            key={r.referenceId}
            type="button"
            onClick={() => onPick(r.referenceId)}
            className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand"
          >
            <Disc3 className="h-5 w-5 text-brand" />
            <span className="min-w-0 flex-1">
              <b className="text-sm">{r.name}</b>
              <span className="block text-xs text-ink-3">
                {r.brand} {r.discType} · {r.material}
              </span>
            </span>
            <span className="text-sm font-semibold">{r.available}</span>
          </button>
        ))}
        {!shown.length && (
          <p className="py-4 text-center text-sm text-ink-3">
            {t ? `Ninguna referencia con disponibles coincide con «${q}».` : 'No hay discos disponibles para entregar.'}
          </p>
        )}
      </div>
    </div>
  )
}

/** Paso 2: el disco, su número si le falta y quién lo recibe. */
function DiscStep({ row, onChangeRef, onClose, onDone }: { row: StockRow; onChangeRef: () => void } & Pick<Props, 'onClose' | 'onDone'>) {
  const discs = useDiscsQuery({ status: 'AVAILABLE', referenceId: row.referenceId })
  const users = useUsersQuery()
  const deliver = useDeliverDisc()
  const techs = activeTechnicians(users.data ?? [])
  const [discId, setDiscId] = useState('')
  const [series, setSeries] = useState<DiscSeries>(defaultSeries(row.material))
  const [typed, setTyped] = useState<number | null>(null)
  const [picked, setPicked] = useState('')
  const [tried, setTried] = useState(false)
  const disc = discs.data?.find((d) => d.id === discId)
  const needsNumber = !!disc && disc.number === null
  const next = useNextNumberQuery(series, needsNumber)
  const sequence = typed ?? next.data?.sequence ?? 0
  const recipientId = picked || (techs.length === 1 ? techs[0].id : '')
  const errors = tried ? deliveryErrors({ discId, recipientId, needsNumber, sequence }) : {}
  const choices = discChoices(discs.data ?? [])

  const save = () => {
    setTried(true)
    if (Object.keys(deliveryErrors({ discId, recipientId, needsNumber, sequence })).length) return
    deliver.mutate({ discId, recipientId, ...(needsNumber && { number: { series, sequence } }) }, { onSuccess: onDone })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
        <Disc3 className="h-5 w-5 text-brand" />
        <span className="min-w-0 flex-1">
          <b className="text-sm">{row.name}</b>
          <span className="block text-xs text-ink-3">
            {row.brand} {row.discType} · {row.material} · {row.available} disponible(s)
          </span>
        </span>
        <Button size="sm" variant="ghost" onClick={onChangeRef}>
          Cambiar
        </Button>
      </div>

      <fieldset>
        <legend className="label">
          Disco <span className="text-bad">*</span>
        </legend>
        {discs.isPending ? (
          <Spinner label="Cargando discos…" />
        ) : discs.isError ? (
          <Alert tone="bad">{errorMessage(discs.error)}</Alert>
        ) : (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Disco">
            {choices.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={c.id === discId}
                onClick={() => setDiscId(c.id)}
                className={`rounded-lg border px-3 py-1.5 text-sm ${c.id === discId ? 'border-brand bg-brand/10 font-semibold' : 'border-line'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
        {errors.discId && <p className="mt-1 text-xs text-bad">{errors.discId}</p>}
      </fieldset>

      {needsNumber && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Serie" required>
            <Select
              aria-label="Serie"
              value={series}
              onChange={(v) => {
                setSeries(v as DiscSeries)
                setTyped(null)
              }}
              options={Object.entries(SERIES_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <Field label="Número" required error={errors.sequence} hint={sequence ? `Quedará como ${formatDiscNumber(series, sequence)}.` : undefined}>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              aria-label="Número del disco"
              className="input"
              value={sequence || ''}
              placeholder={next.isPending ? 'Buscando el siguiente…' : ''}
              onChange={(e) => setTyped(Number(e.target.value))}
            />
          </Field>
        </div>
      )}

      <Field label="Persona que recibe" required error={errors.recipientId}>
        <Select
          aria-label="Persona que recibe"
          value={recipientId}
          onChange={setPicked}
          placeholder={users.isPending ? 'Cargando técnicos…' : 'Selecciona quién recibe…'}
          options={techs.map((u) => ({ value: u.id, label: u.name }))}
        />
      </Field>
      {users.isError && <Alert tone="bad">{errorMessage(users.error)}</Alert>}
      {deliver.isError && <Alert tone="bad">{errorMessage(deliver.error)}</Alert>}

      <div className="flex justify-end gap-2 border-t border-line pt-3">
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="primary" icon={PackageMinus} onClick={save} loading={deliver.isPending} disabled={deliver.isPending}>
          {deliver.isPending ? 'Entregando…' : 'Confirmar entrega'}
        </Button>
      </div>
    </div>
  )
}
