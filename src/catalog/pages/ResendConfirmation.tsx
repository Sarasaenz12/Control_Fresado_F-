import { useState } from 'react'
import { Notice } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { useSession } from '../session/SessionProvider'

export function ResendConfirmation({ email }: { email: string }) {
  const { service } = useSession()
  const { busy, error, run } = useSubmit()
  const [sent, setSent] = useState(false)
  if (sent) return <Notice tone="ok">Te enviamos otro correo a {email}.</Notice>
  return (
    <Notice tone="info">
      <p>
        Confirma tu correo para poder enviar pedidos y ver cómo van. El enlace le llega a <strong>{email}</strong>; mira también en correo no deseado.
      </p>
      {error && <p className="err">{error}</p>}
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            await service.resendConfirmation()
            setSent(true)
          })
        }
      >
        Enviar otra vez
      </button>
    </Notice>
  )
}
