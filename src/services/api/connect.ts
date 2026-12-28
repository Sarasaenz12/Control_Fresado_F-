import { createApi, type ApiOptions } from './client'

/** La dirección del backend viene del entorno (`VITE_API_URL`, ver `.env.example`); sin ella, el backend local. */
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:3000'

/** La conexión de una página con el servidor, y cómo enterarse de que su sesión ya no se pudo renovar. */
export function connectApi(options: Pick<ApiOptions, 'sessionPath'> = {}) {
  const expiredListeners = new Set<() => void>()
  return {
    api: createApi({ baseUrl: API_URL, ...options, onSessionExpired: () => expiredListeners.forEach((cb) => cb()) }),
    /** La página debe llevar a iniciar sesión. Devuelve cómo darse de baja. */
    onSessionExpired(cb: () => void): () => void {
      expiredListeners.add(cb)
      return () => expiredListeners.delete(cb)
    },
  }
}
