// ===== Sesión contra la API: iniciar, recuperar al recargar y cerrar =====
// El token de acceso vive solo en memoria (dentro del cliente de la API); el de refresco va en una cookie HttpOnly.
// Aquí no hay React ni almacenamiento del navegador: solo el flujo de sesión, fácil de probar con un `fetch` simulado.
import type { Api } from '../api/client'

export type Role = 'ADMIN' | 'RECEPTION' | 'TECHNICIAN'

/** Lo mínimo que se sabe de quien inició sesión (lo que devuelve el backend). */
export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
}

interface SessionBody {
  user: SessionUser
  accessToken: string
}

export function createAuthService(api: Api) {
  /** Guarda el token de la sesión recibida y devuelve a la persona. */
  const adopt = ({ user, accessToken }: SessionBody): SessionUser => {
    api.setAccessToken(accessToken)
    return user
  }

  return {
    /** Inicia sesión. Lanza `ApiError` con un mensaje en español que no revela si el correo existe. */
    async login(email: string, password: string): Promise<SessionUser> {
      const body = await api.unwrap<SessionBody>(api.client.POST('/api/auth/login', { body: { email: email.trim().toLowerCase(), password } }) as never)
      return adopt(body)
    },

    /** Al recargar la página: recupera la sesión con la cookie de refresco. `null` si no hay sesión (no es un error). */
    async restore(): Promise<SessionUser | null> {
      try {
        return adopt(await api.unwrap<SessionBody>(api.client.POST('/api/auth/refresh') as never))
      } catch {
        api.setAccessToken(null)
        return null
      }
    },

    /** Cierra la sesión en el servidor (revoca el refresco) y olvida el token; la sesión local se cierra aunque el servidor falle. */
    async logout(): Promise<void> {
      try {
        await api.unwrap<void>(api.client.POST('/api/auth/logout') as never)
      } catch {
        /* el cierre local es lo que importa */
      } finally {
        api.setAccessToken(null)
      }
    },
  }
}

export type AuthService = ReturnType<typeof createAuthService>
