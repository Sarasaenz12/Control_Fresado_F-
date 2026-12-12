// Autenticación simulada: una única usuaria autorizada. Reemplazar por proveedor real.
import { DEMO_USER } from '../data/seed'
import { isEmail } from '../domain/email'

const KEY = 'vantia-session'
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function login(email: string, password: string) {
  await wait(700)
  if (email.trim().toLowerCase() !== DEMO_USER.email) throw new Error('No existe una cuenta autorizada con ese correo.')
  if (password !== DEMO_USER.password) throw new Error('La contraseña no es correcta. Revisa mayúsculas y vuelve a intentarlo.')
  const session = { email: DEMO_USER.email, name: DEMO_USER.name, at: Date.now() }
  try {
    localStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    /* noop */
  }
  return session
}
export function currentSession(): { email: string; name: string } | null {
  try {
    const r = localStorage.getItem(KEY)
    return r ? JSON.parse(r) : null
  } catch {
    return null
  }
}
export function logout() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* noop */
  }
}
export async function requestReset(email: string) {
  await wait(800)
  if (!isEmail(email)) throw new Error('Escribe un correo válido.')
  return true // Simulado: no se envía ningún correo real
}
