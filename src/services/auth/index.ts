import { api } from '../api'
import { createAuthService } from './authService'

/** El servicio de sesión de la app, sobre el cliente de la API compartido. */
export const authService = createAuthService(api)
export type { Role, SessionUser } from './authService'
