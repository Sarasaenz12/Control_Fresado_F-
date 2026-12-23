// ===== Usuarios contra el servidor (puro) =====
// Camila (administración) crea a las personas que entran a la app; el laboratorio (Edgar) solo ve el tablero de
// producción (P7). Aquí se valida igual que el servidor para avisar en el campo; el correo repetido y la regla de no
// dejar la app sin administradora activa los decide el servidor.

export type RoleApi = 'ADMIN' | 'RECEPTION' | 'TECHNICIAN'

export const ROLE_LABEL: Record<RoleApi, string> = { ADMIN: 'Administración', RECEPTION: 'Recepción', TECHNICIAN: 'Laboratorio' }
export const ROLE_HINT: Record<RoleApi, string> = {
  ADMIN: 'Administra discos, órdenes, verificación, reportes y usuarios.',
  RECEPTION: 'Ve órdenes, clientes y producción. No ve discos, inventario ni reportes.',
  TECHNICIAN: 'Solo ve el tablero de producción.',
}

export interface UserDraft {
  name: string
  email: string
  role: RoleApi
  password: string
  confirm: string
}

export type UserField = keyof UserDraft
type Errors = Partial<Record<UserField, string>>
type Result<B> = { ok: true; body: B } | { ok: false; errors: Errors }

export const emptyUserDraft = (): UserDraft => ({ name: '', email: '', role: 'TECHNICIAN', password: '', confirm: '' })

// Formato básico de correo; la validación completa la hace el servidor.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const done = <B>(errors: Errors, body: B): Result<B> => (Object.keys(errors).length ? { ok: false, errors } : { ok: true, body })

function nameError(name: string, errors: Errors) {
  const n = name.trim()
  if (!n) errors.name = 'Escribe el nombre.'
  else if (n.length > 100) errors.name = 'Máximo 100 caracteres.'
  return n
}

/** Contraseña nueva: de 10 a 72 caracteres (el límite de bcrypt) y confirmada. */
export function passwordErrors(password: string, confirm: string): Errors {
  if (password.length < 10 || password.length > 72) return { password: 'Entre 10 y 72 caracteres.' }
  return password === confirm ? {} : { confirm: 'Las contraseñas no coinciden.' }
}

export function newUserBody(d: UserDraft) {
  const errors: Errors = {}
  const name = nameError(d.name, errors)
  const email = d.email.trim()
  if (!EMAIL.test(email) || email.length > 254) errors.email = 'Escribe un correo válido.'
  Object.assign(errors, passwordErrors(d.password, d.confirm))
  return done(errors, { name, email, role: d.role, password: d.password })
}

export function userEditBody(d: Pick<UserDraft, 'name' | 'role'>) {
  const errors: Errors = {}
  const name = nameError(d.name, errors)
  return done(errors, { name, role: d.role })
}

/** Activos primero; dentro de cada grupo, por nombre. */
export const sortUsers = <U extends { name: string; active: boolean }>(users: U[]) =>
  [...users].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'es'))

/** La persona con la sesión abierta: no puede desactivarse ni cambiarse el rol (se quedaría fuera). */
export const isSelf = (u: { id: string }, me: { id: string } | null) => me !== null && u.id === me.id
