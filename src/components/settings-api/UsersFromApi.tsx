// ===== Configuración › Usuarios, desde el servidor =====
// Camila crea y administra a quienes entran a la app. No hay borrado: se desactiva (el servidor cierra sus sesiones).
// La propia cuenta no se desactiva ni cambia de rol desde aquí, para no dejarse fuera.
import { useState } from 'react'
import { KeyRound, Plus } from 'lucide-react'
import { useApp } from '../../store/store'
import { useAuth } from '../../auth/AuthProvider'
import { Alert, Badge, Button, Card, Field, Modal, Select } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { OptionRow } from './OptionRow'
import {
  ROLE_HINT,
  ROLE_LABEL,
  emptyUserDraft,
  isSelf,
  newUserBody,
  passwordErrors,
  sortUsers,
  userEditBody,
  type RoleApi,
  type UserDraft,
  type UserField,
} from '../../domain/usersApi'
import { useCreateUser, useSetUserPassword, useUpdateUser, useUsersQuery, type UserApi } from '../../services/queries/users'

type Errors = Partial<Record<UserField, string>>
const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as RoleApi[]).map((value) => ({ value, label: ROLE_LABEL[value] }))

export function UsersFromApi() {
  const { toast } = useApp()
  const { user: me } = useAuth()
  const query = useUsersQuery()
  const update = useUpdateUser()
  // Qué diálogo está abierto: nuevo, editar un usuario o cambiar su contraseña.
  const [dialog, setDialog] = useState<{ kind: 'new' } | { kind: 'edit' | 'password'; user: UserApi } | null>(null)
  const close = () => setDialog(null)
  const toggle = (u: UserApi, active: boolean) =>
    update.mutate(
      { id: u.id, active },
      {
        onSuccess: () =>
          toast({ tone: 'ok', title: active ? 'Usuario activado' : 'Usuario desactivado', body: active ? undefined : 'Ya no puede iniciar sesión.' }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo cambiar', body: errorMessage(e) }),
      },
    )
  return (
    <Card
      title="Usuarios"
      subtitle="Quienes pueden entrar a la app. Recepción ve órdenes, clientes y producción; Laboratorio, solo el tablero."
      action={
        <Button size="sm" variant="primary" icon={Plus} onClick={() => setDialog({ kind: 'new' })}>
          Agregar
        </Button>
      }
      pad={false}
    >
      <QueryState query={query} loadingLabel="Cargando usuarios…" emptyTitle="Sin usuarios">
        {(users) => (
          <div className="divide-y divide-line/70">
            {sortUsers(users).map((u) => {
              const self = isSelf(u, me)
              return (
                <OptionRow
                  key={u.id}
                  title={u.name}
                  detail={u.email}
                  active={u.active}
                  onToggle={self ? undefined : (v) => toggle(u, v)}
                  onEdit={() => setDialog({ kind: 'edit', user: u })}
                  badges={
                    <>
                      {self && <Badge tone="info">Tú</Badge>}
                      <Badge tone={u.role === 'ADMIN' ? 'brand' : 'mute'}>{ROLE_LABEL[u.role]}</Badge>
                    </>
                  }
                  actions={
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={KeyRound}
                      onClick={() => setDialog({ kind: 'password', user: u })}
                      aria-label="Cambiar contraseña"
                    />
                  }
                />
              )
            })}
          </div>
        )}
      </QueryState>
      {dialog?.kind === 'new' && <UserModal onClose={close} />}
      {dialog?.kind === 'edit' && <UserModal user={dialog.user} self={isSelf(dialog.user, me)} onClose={close} />}
      {dialog?.kind === 'password' && <PasswordModal user={dialog.user} onClose={close} />}
    </Card>
  )
}

/** Campo de texto con su etiqueta (también como `aria-label`, para que el error no cambie su nombre accesible). */
function TextField({
  label,
  value,
  error,
  onChange,
  type = 'text',
  autoFocus,
}: {
  label: string
  value: string
  error?: string
  onChange: (v: string) => void
  type?: string
  autoFocus?: boolean
}) {
  return (
    <Field label={label} error={error}>
      <input
        ref={autoFocus ? focusOnMount : undefined}
        aria-label={label}
        className="input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
      />
    </Field>
  )
}

function PasswordFields({
  d,
  errors,
  set,
}: {
  d: Pick<UserDraft, 'password' | 'confirm'>
  errors: Errors
  set: (f: 'password' | 'confirm') => (v: string) => void
}) {
  return (
    <>
      <TextField label="Contraseña" type="password" value={d.password} error={errors.password} onChange={set('password')} />
      <TextField label="Repetir contraseña" type="password" value={d.confirm} error={errors.confirm} onChange={set('confirm')} />
    </>
  )
}

function DialogFooter({ onClose, onSave, saving }: { onClose: () => void; onSave: () => void; saving: boolean }) {
  return (
    <>
      <Button onClick={onClose}>Cancelar</Button>
      <Button variant="primary" onClick={onSave} loading={saving}>
        Guardar
      </Button>
    </>
  )
}

/** Sin `user`, crea (con contraseña inicial); con él, edita nombre y rol (el rol no, si es la propia cuenta). */
function UserModal({ user, self = false, onClose }: { user?: UserApi; self?: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const [d, setD] = useState<UserDraft>(user ? { ...emptyUserDraft(), name: user.name, role: user.role } : emptyUserDraft())
  const [errors, setErrors] = useState<Errors>({})
  const create = useCreateUser()
  const update = useUpdateUser()
  const set = (f: UserField) => (v: string) => setD({ ...d, [f]: v })
  const save = () => {
    const done = { onSuccess: () => (toast({ tone: 'ok', title: user ? 'Usuario actualizado' : 'Usuario creado' }), onClose()) }
    if (user) {
      const r = userEditBody(d)
      setErrors(r.ok ? {} : r.errors)
      if (r.ok) update.mutate({ id: user.id, ...(self ? { name: r.body.name } : r.body) }, done)
    } else {
      const r = newUserBody(d)
      setErrors(r.ok ? {} : r.errors)
      if (r.ok) create.mutate(r.body, done)
    }
  }
  const serverError = create.error ?? update.error
  return (
    <Modal
      open
      onClose={onClose}
      title={user ? `Editar ${user.name}` : 'Nuevo usuario'}
      size="sm"
      footer={<DialogFooter onClose={onClose} onSave={save} saving={create.isPending || update.isPending} />}
    >
      <div className="space-y-3">
        {serverError && <Alert tone="bad">{errorMessage(serverError)}</Alert>}
        <TextField label="Nombre" value={d.name} error={errors.name} onChange={set('name')} autoFocus />
        {user ? (
          <Field label="Correo" hint="El correo no se cambia.">
            <input className="input" value={user.email} disabled />
          </Field>
        ) : (
          <TextField label="Correo" type="email" value={d.email} error={errors.email} onChange={set('email')} />
        )}
        {!self && (
          <Field label="Rol" hint={ROLE_HINT[d.role]}>
            <Select aria-label="Rol" value={d.role} onChange={set('role')} options={ROLE_OPTIONS} />
          </Field>
        )}
        {!user && <PasswordFields d={d} errors={errors} set={set} />}
      </div>
    </Modal>
  )
}

/** Define una contraseña nueva; el servidor cierra las sesiones abiertas de esa persona. */
function PasswordModal({ user, onClose }: { user: UserApi; onClose: () => void }) {
  const { toast } = useApp()
  const [d, setD] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState<Errors>({})
  const setPassword = useSetUserPassword()
  const save = () => {
    const invalid = passwordErrors(d.password, d.confirm)
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setPassword.mutate(
      { id: user.id, password: d.password },
      { onSuccess: () => (toast({ tone: 'ok', title: 'Contraseña actualizada', body: 'Debe volver a iniciar sesión con la nueva.' }), onClose()) },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Contraseña de ${user.name}`}
      size="sm"
      footer={<DialogFooter onClose={onClose} onSave={save} saving={setPassword.isPending} />}
    >
      <div className="space-y-3">
        {setPassword.isError && <Alert tone="bad">{errorMessage(setPassword.error)}</Alert>}
        <PasswordFields d={d} errors={errors} set={(f) => (v) => setD({ ...d, [f]: v })} />
      </div>
    </Modal>
  )
}
