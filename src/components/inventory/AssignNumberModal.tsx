import { useEffect, useState } from 'react'
import { Hash } from 'lucide-react'
import type { Disc } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Field, Modal } from '../ui'
import { nm } from '../domain'
import { nextDiscNumbers, numberError, referenceFull } from '../../domain/inventory'
import { DiscNumberInput } from './shared'

// ---------- Asignar o corregir número (registros heredados) ----------
export function AssignNumberModal({ disc, onClose }: { disc: Disc | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [n, setN] = useState('')
  const [why, setWhy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (disc) {
      setN(disc.number ? '' : nextDiscNumbers(s, 1)[0].slice(1))
      setWhy('')
      setErr('')
    }
  }, [disc]) // eslint-disable-line
  if (!disc) return null
  const correcting = !!disc.number
  const save = () => {
    const e = numberError(s, n, disc.id)
    if (e) return setErr(e)
    if (correcting && why.trim().length < 5) return setErr('Indica el motivo de la corrección (mínimo 5 caracteres).')
    const r = act.assignNumber(disc.id, n, why.trim() || undefined)
    if (r.error) return setErr(r.error)
    toast({
      tone: 'ok',
      title: `Número #${n.replace(/^0+/, '')} ${correcting ? 'corregido' : 'asignado'}`,
      body: 'Ya puede seleccionarse en las verificaciones.',
    })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={correcting ? `Corregir número del disco ${disc.number}` : 'Asignar número de disco'}
      subtitle={disc.reference ? referenceFull(s, disc.reference) : nm(s.catalogs.brands, disc.brand)}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Hash} disabled={!n} onClick={save}>
            {correcting ? 'Guardar corrección' : 'Asignar número'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Número de disco"
          error={err}
          hint={correcting ? 'El número anterior se conserva en el historial.' : 'Se sugiere el siguiente consecutivo. Debe ser único.'}
        >
          <DiscNumberInput
            autoFocus
            value={n}
            error={!!err}
            ariaLabel="Número de disco"
            onChange={(v) => {
              setN(v)
              setErr('')
            }}
          />
        </Field>
        {correcting && (
          <Field label="Motivo de la corrección" required>
            <input className="input" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Ej.: Se digitó mal el número." />
          </Field>
        )}
      </div>
    </Modal>
  )
}
