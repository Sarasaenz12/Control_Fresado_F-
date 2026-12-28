import { useState } from 'react'
import { Frame } from '../components/Frame'
import { Notice, PasswordField, SubmitButton, TextField } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'

/** `reason`: por qué se le pide entrar, cuando venía a otra cosa. */
export function SignIn({ reason }: { reason?: string }) {
  const { service, setProfile } = useSession()
  const { busy, error, run } = useSubmit()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  return (
    <Frame eyebrow="Catálogo VANTIA" title="Entra a tu cuenta" lead={reason ?? 'Con tu cuenta ves tus precios y haces tus pedidos.'}>
      {error && <Notice tone="bad">{error}</Notice>}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(async () => setProfile(await service.signIn(email, password)))
        }}
      >
        <TextField label="Correo" type="email" autoComplete="username" required value={email} onChange={setEmail} />
        <PasswordField label="Contraseña" autoComplete="current-password" required value={password} onChange={setPassword} />
        <SubmitButton busy={busy}>Entrar</SubmitButton>
      </form>
      <p className="links">
        <a href={PATHS.forgot}>Olvidé mi contraseña</a>
        <a href={PATHS.register}>Crear una cuenta</a>
      </p>
    </Frame>
  )
}
