import { useState } from 'react'
import { Frame } from '../components/Frame'
import { Notice, PasswordField, SubmitButton } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { MIN_PASSWORD, passwordError } from '../domain/account'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'

export function ResetPassword({ token }: { token: string }) {
  const { service, signOut } = useSession()
  const { busy, error, run } = useSubmit()
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [done, setDone] = useState(false)
  const problem = passwordError(password)
  if (done) {
    return (
      <Frame title="Contraseña cambiada" lead="Por seguridad cerramos tu cuenta en todos los dispositivos. Entra con la nueva.">
        <a className="btn" href={PATHS.signIn()}>
          Entrar
        </a>
      </Frame>
    )
  }
  return (
    <Frame title="Escribe tu nueva contraseña">
      {error && (
        <Notice tone="bad">
          {error} <a href={PATHS.forgot}>Pedir otro enlace</a>
        </Notice>
      )}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setSubmitted(true)
          if (problem) return
          void run(async () => {
            await service.resetPassword(token, password)
            await signOut()
            setDone(true)
          })
        }}
      >
        <PasswordField
          label="Contraseña nueva"
          help={`Mínimo ${MIN_PASSWORD} caracteres.`}
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={submitted ? problem : undefined}
        />
        <SubmitButton busy={busy}>Guardar contraseña</SubmitButton>
      </form>
    </Frame>
  )
}
