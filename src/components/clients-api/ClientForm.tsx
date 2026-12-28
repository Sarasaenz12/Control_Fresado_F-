// ===== Datos de un cliente: el mismo formulario para agregar, editar y agregar desde una orden =====
import { useState } from 'react'
import { useIsAdmin } from '../../auth/role'
import { Alert, Button, Field, Select, Toggle } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { CLIENT_TYPE_LABEL, clientBody, clientErrors, toClientDraft, type ClientApi, type ClientDraft, type ClientTypeApi } from '../../domain/clientsApi'
import { useSaveClient } from '../../services/queries/clients'

const TYPES = Object.entries(CLIENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))

export function ClientForm({
  client = null,
  name,
  submitLabel,
  onCancel,
  onSaved,
}: {
  /** Nulo = cliente nuevo. */
  client?: ClientApi | null
  /** Nombre ya escrito al buscarlo. */
  name?: string
  submitLabel: string
  onCancel: () => void
  onSaved: (client: ClientApi) => void
}) {
  const [draft, setDraft] = useState(() => toClientDraft(client, name))
  const [active, setActive] = useState(client?.active ?? true)
  const [submitted, setSubmitted] = useState(false)
  const save = useSaveClient()
  // De Camila: apagar o prender un cliente y, en una ficha ya creada, corregir su tipo o su ReTHUS (deciden sus precios).
  const isAdmin = useIsAdmin()
  const canReclassify = isAdmin || !client
  const errors = submitted ? clientErrors(draft) : {}
  const submit = () => {
    setSubmitted(true)
    if (Object.keys(clientErrors(draft)).length === 0) save.mutate({ ...clientBody(draft), id: client?.id, ...(isAdmin && { active }) }, { onSuccess: onSaved })
  }
  const input = (field: Exclude<keyof ClientDraft, 'type'>, label: string, extra: { type?: string; hint?: string; required?: boolean } = {}) => (
    <Field label={label} error={errors[field]} hint={extra.hint} required={extra.required}>
      <input
        // Al abrirse, se sigue por el nombre: en una orden, el foco estaba en el buscador.
        ref={field === 'name' ? focusOnMount : undefined}
        className="input"
        type={extra.type ?? 'text'}
        value={draft[field]}
        onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
      />
    </Field>
  )
  return (
    <div className="space-y-4">
      {save.isError && <Alert tone="bad">{errorMessage(save.error)}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        {input('name', 'Nombre', { required: true })}
        {canReclassify && (
          <Field label="Tipo" error={errors.type} required hint="Técnico es el que compra, no el del laboratorio.">
            <Select value={draft.type} onChange={(v) => setDraft({ ...draft, type: v as ClientTypeApi })} options={TYPES} placeholder="Elegir…" />
          </Field>
        )}
        {client && isAdmin && draft.type === 'DOCTOR' && input('rethus', 'ReTHUS', { hint: 'Lo escribe el cliente al registrarse; aquí solo se corrige.' })}
        {input('address', 'Dirección')}
        {input('phone', 'Celular', { type: 'tel' })}
        {input('email', 'Correo', { type: 'email', hint: 'Opcional.' })}
      </div>
      {client && isAdmin && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2.5">
          <span>
            <span className="block text-sm font-semibold">Cliente activo</span>
            <span className="block text-xs text-ink-3">Apagado no sale al crear órdenes; las que ya tiene se conservan.</span>
          </span>
          <Toggle checked={active} onChange={setActive} label="Cliente activo" />
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" onClick={submit} loading={save.isPending}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
