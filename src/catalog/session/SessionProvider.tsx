// ===== Quién está dentro del catálogo =====
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { AccountService } from '../services/accountService'
import type { ClientProfile } from '../domain/account'

/** `offline`: no se pudo preguntar. Su sesión sigue viva y no se le pide entrar otra vez. */
export type SessionStatus = 'loading' | 'offline' | 'anonymous' | 'signedIn'

export interface SessionDeps {
  service: AccountService
  onSessionExpired: (cb: () => void) => () => void
}

interface SessionValue {
  status: SessionStatus
  profile: ClientProfile | null
  service: AccountService
  /** Quien acaba de entrar, o sus datos ya cambiados. */
  setProfile: (profile: ClientProfile) => void
  signOut: () => Promise<void>
  retry: () => void
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ deps, children }: { deps: SessionDeps; children: React.ReactNode }) {
  const { service, onSessionExpired } = deps
  const [session, setSession] = useState<Pick<SessionValue, 'status' | 'profile'>>({ status: 'loading', profile: null })

  const setProfile = useCallback((profile: ClientProfile) => setSession({ status: 'signedIn', profile }), [])
  const leave = useCallback(() => setSession({ status: 'anonymous', profile: null }), [])
  const retry = useCallback(() => {
    setSession({ status: 'loading', profile: null })
    service.restore().then(
      (profile) => (profile ? setProfile(profile) : leave()),
      () => setSession({ status: 'offline', profile: null }),
    )
  }, [service, setProfile, leave])

  useEffect(retry, [retry])
  useEffect(() => onSessionExpired(leave), [onSessionExpired, leave])

  const signOut = useCallback(async () => {
    await service.signOut()
    leave()
  }, [service, leave])

  const value = useMemo(() => ({ ...session, service, setProfile, signOut, retry }), [session, service, setProfile, signOut, retry])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession debe usarse dentro de <SessionProvider>.')
  return value
}
