import { useEffect, useRef } from 'react'
import { Frame } from '../components/Frame'
import { Notice } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import type { ClientProfile } from '../domain/account'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'
import { ResendConfirmation } from './ResendConfirmation'

/** Quien abre el enlace ya entró a su cuenta: el servidor lo exige (ver `App`). */
export function ConfirmEmail({ token, profile }: { token: string; profile: ClientProfile }) {
  const { service, setProfile } = useSession()
  const { error, run } = useSubmit()
  const started = useRef(false)
  useEffect(() => {
    // El enlace sirve una sola vez: se gasta en un único envío.
    if (started.current) return
    started.current = true
    void run(async () => setProfile(await service.confirmEmail(token)))
  }, [run, service, setProfile, token])

  if (profile.emailVerified) {
    return (
      <Frame title="Correo confirmado" lead={`${profile.email} ya quedó confirmado. Puedes enviar tus pedidos.`}>
        <a className="btn" href={PATHS.home}>
          Continuar
        </a>
      </Frame>
    )
  }
  return (
    <Frame title="Confirma tu correo" lead={error ? undefined : 'Un momento…'}>
      {error && (
        <>
          <Notice tone="bad">{error}</Notice>
          <ResendConfirmation email={profile.email} />
        </>
      )}
    </Frame>
  )
}
