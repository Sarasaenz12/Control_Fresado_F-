// ===== Sesión en React: quién está dentro y las acciones de entrar y salir =====
// Todo el flujo vive en `services/auth`; aquí solo se expone al árbol de componentes. Las dependencias se inyectan para probarlo.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/auth'
import { onSessionExpired } from '../services/api'
import type { AuthService, SessionUser } from '../services/auth/authService'

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated'

export interface AuthDeps {
  service: AuthService
  /** Se suscribe al aviso de «la sesión no se pudo renovar»; devuelve cómo darse de baja. */
  onSessionExpired: (cb: () => void) => () => void
}

const realDeps: AuthDeps = { service: authService, onSessionExpired }

interface AuthValue {
  status: AuthStatus
  user: SessionUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children, deps = realDeps }: { children: React.ReactNode; deps?: AuthDeps }) {
  const { service } = deps
  const [user, setUser] = useState<SessionUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  // Al abrir la app (o recargar): intenta recuperar la sesión con la cookie de refresco.
  useEffect(() => {
    let alive = true
    void service.restore().then((u) => {
      if (!alive) return
      setUser(u)
      setStatus(u ? 'authenticated' : 'anonymous')
    })
    return () => {
      alive = false
    }
  }, [service])

  // Sesión vencida: se vuelve al login SIN tocar la ruta, así al volver a entrar la persona sigue donde estaba.
  useEffect(
    () =>
      deps.onSessionExpired(() => {
        setUser(null)
        setStatus('anonymous')
      }),
    [deps],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const u = await service.login(email, password)
      setUser(u)
      setStatus('authenticated')
    },
    [service],
  )

  const logout = useCallback(async () => {
    await service.logout()
    setUser(null)
    setStatus('anonymous')
  }, [service])

  const value = useMemo(() => ({ status, user, login, logout }), [status, user, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>.')
  return ctx
}
