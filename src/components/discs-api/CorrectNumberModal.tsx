// ===== Corregir el número de un disco (solo Camila, con motivo, hacia un número libre; el anterior queda quemado) =====
// Propone el siguiente libre de la serie y dice en vivo si el número escrito se puede usar; el servidor decide al guardar.
import { useEffect, useState } from 'react'
import { Button, Field, Modal, Select, cx, useDebounced } from '../ui'
import { errorMessage } from '../QueryState'
import { useApp } from '../../store/store'
import { SERIES_LABEL, formatDiscNumber, type DiscSeries } from '../../domain/deliveryDraft'
import { availabilityMessage, correctionReasonError, parseDiscNumber, sequenceError } from '../../domain/numberCorrection'
import { useCorrectDiscNumber, useNextNumberQuery, useNumberAvailabilityQuery, type DiscApi } from '../../services/queries/discs'

const SERIES_OPTIONS = (Object.keys(SERIES_LABEL) as DiscSeries[]).map((s) => ({ value: s, label: SERIES_LABEL[s] }))

export function CorrectNumberModal({ disc, onClose }: { disc: DiscApi; onClose: () => void }) {
  const { toast } = useApp()
  const current = parseDiscNumber(disc.number)
  const [series, setSeries] = useState<DiscSeries>(current?.series ?? 'NUMERIC')
  const [raw, setRaw] = useState('')
  // Mientras Camila no escriba, el número sigue la sugerencia de la serie elegida.
  const [edited, setEdited] = useState(false)
  const [reason, setReason] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const correct = useCorrectDiscNumber(disc.id)

  const suggestion = useNextNumberQuery(series, true)
  useEffect(() => {
    if (!edited && suggestion.data?.series === series) setRaw(String(suggestion.data.sequence))
  }, [edited, series, suggestion.data])

  const seqError = sequenceError(raw, series, current)
  const typed = useDebounced(raw)
  const settled = typed === raw && !seqError
  const availability = useNumberAvailabilityQuery(series, Number(typed), settled)
  const free = settled && availability.data?.available === true
  const reasonError = correctionReasonError(reason)
  const canSave = free && !reasonError && !correct.isPending

  const save = () => {
    const sequence = Number(raw)
    setFailure(null)
    correct.mutate(
      { series, sequence, reason },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: 'Número corregido', body: `${disc.number} → ${formatDiscNumber(series, sequence)}` })
          onClose()
        },
        onError: (e) => setFailure(errorMessage(e)),
      },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Corregir el número ${disc.number}`}
      subtitle="El número actual queda quemado y no se vuelve a usar; el disco conserva su historia."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!canSave} loading={correct.isPending} onClick={save}>
            Corregir
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Serie">
            <Select
              aria-label="Serie"
              value={series}
              onChange={(s) => {
                setSeries(s as DiscSeries)
                setEdited(false)
              }}
              options={SERIES_OPTIONS}
            />
          </Field>
          <Field label="Número nuevo" error={raw ? (seqError ?? undefined) : undefined} required>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              className="input"
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value)
                setEdited(true)
              }}
            />
          </Field>
        </div>
        {settled && availability.data && (
          <p role="status" className={cx('text-sm', availability.data.available ? 'text-ok' : 'text-bad')}>
            {availabilityMessage(availability.data)}
          </p>
        )}
        <Field label="Motivo de la corrección" error={reason ? (reasonError ?? undefined) : undefined} required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: Se escribió #282 en el disco y era #228."
          />
        </Field>
        {failure && (
          <p role="alert" className="text-sm text-bad">
            {failure}
          </p>
        )}
      </div>
    </Modal>
  )
}
