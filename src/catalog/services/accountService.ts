// ===== La cuenta del cliente contra el servidor =====
// El token de acceso vive solo en memoria; lo que mantiene la sesión abierta es una cookie que el código no puede leer.
import type { Api } from '../../services/api/client'
import { toApiError } from '../../services/api/errors'
import { profileBody, registrationBody, type ClientProfile, type ProfileDraft, type RegistrationDraft } from '../domain/account'

interface SessionBody {
  client: ClientProfile
  accessToken: string
}

export function createAccountService(api: Api) {
  const { client } = api
  const adopt = ({ client: profile, accessToken }: SessionBody) => {
    api.setAccessToken(accessToken)
    return profile
  }

  const profile = () => api.unwrap<ClientProfile>(client.GET('/api/portal/me') as never)

  return {
    register: async (draft: RegistrationDraft) =>
      adopt(await api.unwrap<SessionBody>(client.POST('/api/portal/auth/register', { body: registrationBody(draft) }) as never)),

    signIn: async (email: string, password: string) =>
      adopt(await api.unwrap<SessionBody>(client.POST('/api/portal/auth/login', { body: { email: email.trim().toLowerCase(), password } }) as never)),

    /** Al abrir el catálogo. Nulo si no hay sesión; sin conexión lanza, para no confundirlo con haber salido. */
    async restore(): Promise<ClientProfile | null> {
      try {
        return adopt(await api.unwrap<SessionBody>(client.POST('/api/portal/auth/refresh') as never))
      } catch (cause) {
        const error = toApiError(cause)
        if (error.status === 401) return null
        throw error
      }
    },

    /** La sesión de este dispositivo se cierra aunque el servidor falle. */
    async signOut() {
      try {
        await api.unwrap<void>(client.POST('/api/portal/auth/logout') as never)
      } catch {
        /* el cierre local es lo que importa */
      } finally {
        api.setAccessToken(null)
      }
    },

    profile,

    updateProfile: (draft: ProfileDraft) => api.unwrap<ClientProfile>(client.PATCH('/api/portal/me', { body: profileBody(draft) }) as never),

    resendConfirmation: () => api.unwrap<void>(client.POST('/api/portal/me/email-confirmation') as never),

    async confirmEmail(token: string) {
      await api.unwrap<void>(client.POST('/api/portal/me/confirm-email', { body: { token } }) as never)
      // Pudo unirse a una ficha que ya existía: los datos se vuelven a leer.
      return profile()
    },

    requestPasswordReset: (email: string) =>
      api.unwrap<void>(client.POST('/api/portal/auth/forgot-password', { body: { email: email.trim().toLowerCase() } }) as never),

    resetPassword: (token: string, password: string) =>
      api.unwrap<void>(client.POST('/api/portal/auth/reset-password', { body: { token, password } }) as never),
  }
}

export type AccountService = ReturnType<typeof createAccountService>
