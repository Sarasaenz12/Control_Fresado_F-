import { useState } from 'react'
import { Frame } from '../components/Frame'
import { Notice, SubmitButton, TextField } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'

export function ForgotPassword() {
  const { service } = useSession()
  const { busy, error, run } = useSubmit()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <Frame title="Cambia tu contraseña" lead="Escribe el correo de tu cuenta y te enviamos un enlace para poner una nueva.">
      {error && <Notice tone="bad">{error}</Notice>}
      {sent ? (
        <Notice tone="ok">Si ese correo tiene una cuenta, en un momento le llega el enlace. Vence en 1 hora. Mira también en correo no deseado.</Notice>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await service.requestPasswordReset(email)
              setSent(true)
            })
          }}
        >
          <TextField label="Correo" type="email" autoComplete="username" required value={email} onChange={setEmail} />
          <SubmitButton busy={busy}>Enviar enlace</SubmitButton>
        </form>
      )}
      <p className="links">
        <a href={PATHS.signIn()}>Volver a entrar</a>
      </p>
    </Frame>
  )
}
