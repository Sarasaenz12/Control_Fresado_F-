// ===== Registrar un disco histórico =====
// Para los que ya estaban en la fresadora o retirados antes de Vantia. No suma existencias.
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { ReferenceModal } from '../settings-api'
import { discTitle } from '../../domain/discsApi'
import { emptyHistoricalDraft, historicalBody, type HistoricalDraft, type HistoricalErrors, type HistoricalStatusApi } from '../../domain/historicalDiscApi'
import { today } from '../../domain/labels'
import { AREA_LABEL, type OrderAreaApi } from '../../domain/orderListApi'
import { discSpecs } from '../../domain/verificationApi'
import { useRegisterHistoricalDisc } from '../../services/queries/discs'
import { useReferencesQuery } from '../../services/queries/inventory'

const STATUS_OPTIONS = [
  { value: 'IN_USE', label: 'En uso' },
  { value: 'RETIRED', label: 'Retirado' },
]
const AREA_OPTIONS = Object.entries(AREA_LABEL).map(([value, label]) => ({ value, label }))

export function HistoricalDiscModal({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [d, setD] = useState<HistoricalDraft>(emptyHistoricalDraft)
  const [errors, setErrors] = useState<HistoricalErrors>({})
  const [newReference, setNewReference] = useState(false)
  const references = useReferencesQuery().data ?? []
  const register = useRegisterHistoricalDisc()
  const set =
    <K extends keyof HistoricalDraft>(k: K) =>
    (v: HistoricalDraft[K]) =>
      setD((current) => ({ ...current, [k]: v }))
  const save = () => {
    const r = historicalBody(d, today())
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok) return
    register.mutate(r.body, {
      onSuccess: (disc) => {
        toast({ tone: 'ok', title: `Disco ${discTitle(disc)} registrado`, body: 'No suma a las existencias.' })
        onClose()
        go('/discos/' + disc.id)
      },
    })
  }
  const date = (k: 'deliveredOn' | 'endedOn', label: string) => (
    <Field label={label} error={errors[k]}>
      <input aria-label={label} type="date" className="input" max={today()} value={d[k]} onChange={(e) => set(k)(e.target.value)} />
    </Field>
  )
  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Registrar disco histórico"
        subtitle="Para discos que ya estaban en uso o retirados antes de Vantia. No suma a las existencias."
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" onClick={save} loading={register.isPending}>
              Registrar disco
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {register.isError && <Alert tone="bad">{errorMessage(register.error)}</Alert>}
          <Field label="Número o código" error={errors.tag} hint="Como está escrito en el disco: 160, PM05 o ZR-00160." required>
            <input ref={focusOnMount} aria-label="Número o código" className="input" value={d.tag} onChange={(e) => set('tag')(e.target.value)} />
          </Field>
          <Field label="Referencia" error={errors.referenceId} hint="Material, marca, tipo, color y altura." required>
            <Select
              aria-label="Referencia"
              value={d.referenceId}
              onChange={set('referenceId')}
              placeholder="Elegir…"
              options={references.map((r) => ({ value: r.id, label: discSpecs({ reference: r.name }, r) }))}
            />
          </Field>
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setNewReference(true)}>
            No está: crear la referencia
          </Button>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Área" error={errors.area} required>
              <Select aria-label="Área" value={d.area} onChange={(v) => set('area')(v as OrderAreaApi)} placeholder="Elegir…" options={AREA_OPTIONS} />
            </Field>
            <Field label="Estado">
              <Select aria-label="Estado" value={d.status} onChange={(v) => set('status')(v as HistoricalStatusApi)} options={STATUS_OPTIONS} />
            </Field>
            {date('deliveredOn', 'Fecha de entrega, si se conoce')}
            {d.status === 'RETIRED' && date('endedOn', 'Fecha final, si se conoce')}
          </div>
          <Field label="Observaciones" error={errors.notes}>
            <input aria-label="Observaciones" className="input" value={d.notes} onChange={(e) => set('notes')(e.target.value)} />
          </Field>
        </div>
      </Modal>
      {newReference && <ReferenceModal reference={null} onClose={() => setNewReference(false)} onCreated={(r) => set('referenceId')(r.id)} />}
    </>
  )
}
