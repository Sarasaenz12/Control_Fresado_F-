import { createContext, useContext } from 'react'
import type { SessionUser } from '../services/auth/authService'

/** Quien tiene la sesión abierta; lo pone `App`. Nulo fuera de la app (en las pruebas de un componente suelto). */
export const SessionContext = createContext<SessionUser | null>(null)

export const useSessionUser = () => useContext(SessionContext)

/**
 * Rol de quien tiene la sesión, para mostrar u ocultar. Solo decide qué se ve: el servidor revisa el permiso en cada
 * petición, así que el valor sin sesión no abre nada.
 */
export const useRole = () => useSessionUser()?.role ?? 'ADMIN'
export const useIsAdmin = () => useRole() === 'ADMIN'
