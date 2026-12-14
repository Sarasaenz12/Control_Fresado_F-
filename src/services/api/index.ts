import { createApi } from './client'

/** La dirección del backend viene del entorno (`VITE_API_URL`, ver `.env.example`); sin ella, el backend local. */
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const expiredListeners = new Set<() => void>()

export const api = createApi({ baseUrl: API_URL, onSessionExpired: () => expiredListeners.forEach((cb) => cb()) })

/** Avisa cuando la sesión no se pudo renovar (la app debe llevar a iniciar sesión). Devuelve cómo darse de baja. */
export function onSessionExpired(cb: () => void): () => void {
  expiredListeners.add(cb)
  return () => expiredListeners.delete(cb)
}
export { ApiError, messageFor, toApiError } from './errors'
export type { ErrorBody } from './errors'
