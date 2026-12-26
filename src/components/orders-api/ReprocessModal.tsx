// ===== Registrar un reproceso: qué fresado se repitió, con qué discos y por qué =====
import { useState } from 'react'
import { Alert, Button, Field, Modal, Segmented, Select } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { changeMode, type VerifyEntry } from '../../domain/verification'
import { discTag, entriesError, reasonError } from '../../domain/verificationApi'
import { useRegisterReprocess, useVerificationsQuery, useVerificationStatusQuery, type VerificationApi } from '../../services/queries/verification'
import { DiscRows, nextKey } from './DiscRows'
import { useDiscCatalog } from './DiscPickerFromApi'

/** `procedureId` u `originalId` ya elegidos según desde dónde se abra. */
export function ReprocessModal({
  orderId,
  procedureId,
  originalId = '',
  onClose,
}: {
  orderId: string
  procedureId?: string
  originalId?: string
  onClose: () => void
}) {
  const verifications = useVerificationsQuery(orderId)
  return (
    <QueryState query={verifications} isEmpty={() => false} loadingLabel="Cargando los fresados…">
      {(all) => {
        const milled = all.filter((v) => v.revertedAt === null && (!procedureId || v.procedureId === procedureId))
        return <ReprocessForm orderId={orderId} milled={milled} originalId={originalId || (milled.length === 1 ? milled[0].id : '')} onClose={onClose} />
      }}
    </QueryState>
  )
}

function ReprocessForm({ orderId, milled, originalId, onClose }: { orderId: string; milled: VerificationApi[]; originalId: string; onClose: () => void }) {
  const { byId } = useDiscCatalog()
  const lines = useVerificationStatusQuery(orderId).data?.lines ?? []
  const mutation = useRegisterReprocess()
  const [original, setOriginal] = useState(originalId)
  const [mode, setMode] = useState<'uno' | 'varios'>('uno')
  const [entries, setEntries] = useState<VerifyEntry[]>([{ key: 1, disc: '', qty: 1 }])
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const source = milled.find((v) => v.id === original)
  const errors = { original: source ? undefined : 'Elige el fresado que se repitió.', entries: entriesError(entries), reason: reasonError(reason) }
  const nameOf = (v: VerificationApi) =>
    `${lines.find((l) => l.procedureId === v.procedureId)?.workType ?? 'Trabajo'} · ${discTag(byId.get(v.discId))} · ${v.pieces} pieza(s)`
  const save = () => {
    setTried(true)
    if (!source || errors.entries || errors.reason) return
    mutation.mutate(
      {
        orderId,
        procedureId: source.procedureId,
        originalVerificationId: source.id,
        reason,
        entries: entries.map((e) => ({ discId: e.disc, pieces: e.qty })),
      },
      { onSuccess: onClose },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar reproceso"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={mutation.isPending} disabled={mutation.isPending} onClick={save}>
            Registrar reproceso
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-2">Piezas que se volvieron a fresar. Suman a las piezas físicas, no a las válidas.</p>
        <Field label="Fresado que se repitió" error={tried ? errors.original : undefined}>
          <Select
            aria-label="Fresado que se repitió"
            value={original}
            onChange={setOriginal}
            placeholder="Elige el fresado"
            options={milled.map((v) => ({ value: v.id, label: nameOf(v) }))}
          />
        </Field>
        <div>
          <p className="label">¿Con qué se volvió a fresar?</p>
          <Segmented
            value={mode}
            onChange={(m) => (setMode(m), setEntries(changeMode(entries, m, nextKey(entries))))}
            options={[
              { value: 'uno', label: 'Un solo disco' },
              { value: 'varios', label: 'Varios discos' },
            ]}
          />
        </div>
        <DiscRows entries={entries} onChange={setEntries} many={mode === 'varios'} />
        {tried && errors.entries && <Alert tone="bad">{errors.entries}</Alert>}
        <Field label="Motivo" error={tried ? (errors.reason ?? undefined) : undefined}>
          <textarea aria-label="Motivo" className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
      </div>
    </Modal>
  )
}
