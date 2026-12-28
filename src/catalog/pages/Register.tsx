import { useState } from 'react'
import { Frame } from '../components/Frame'
import { Notice, PasswordField, SubmitButton, TextField } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { CLIENT_TYPE_LABEL, MIN_PASSWORD, newRegistration, onlyDigits, registrationErrors, type ClientType, type RegistrationDraft } from '../domain/account'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'

export function Register({ productId }: { productId?: string }) {
  const [type, setType] = useState<ClientType | null>(null)
  return type ? <RegistrationForm type={type} onBack={() => setType(null)} /> : <WhoAreYou onAnswer={setType} productId={productId} />
}

function WhoAreYou({ onAnswer, productId }: { onAnswer: (type: ClientType) => void; productId?: string }) {
  return (
    <Frame eyebrow="Crear cuenta" title="Cuéntanos quién eres" lead="Así te mostramos tu catálogo con tus precios.">
      <p className="q" id="question">
        ¿Eres odontólogo?
      </p>
      <div className="opts" role="group" aria-labelledby="question">
        <button type="button" className="opt" onClick={() => onAnswer('DOCTOR')}>
          Sí
        </button>
        <button type="button" className="opt" onClick={() => onAnswer('DENTAL_TECHNICIAN')}>
          No
        </button>
      </div>
      <p className="links">
        <a href={PATHS.signIn(productId)}>Ya tengo cuenta</a>
      </p>
    </Frame>
  )
}

function RegistrationForm({ type, onBack }: { type: ClientType; onBack: () => void }) {
  const { service, setProfile } = useSession()
  const { busy, error, run } = useSubmit()
  const [draft, setDraft] = useState(() => newRegistration(type))
  const [submitted, setSubmitted] = useState(false)
  const errors = submitted ? registrationErrors(draft) : {}
  const change = (patch: Partial<RegistrationDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const submit = () => {
    setSubmitted(true)
    if (Object.keys(registrationErrors(draft)).length > 0) return
    void run(async () => setProfile(await service.register(draft)))
  }
  return (
    <Frame eyebrow={CLIENT_TYPE_LABEL[type]} title="Crea tu cuenta" lead="Entras de una vez, sin esperar aprobación.">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {type === 'DOCTOR' && (
          <TextField
            label="Número de ReTHUS"
            help="Es el número de tu registro profesional (mínimo 7 dígitos)."
            inputMode="numeric"
            autoComplete="off"
            maxLength={15}
            placeholder="Ej: 1234567"
            value={draft.rethus}
            onChange={(v) => change({ rethus: onlyDigits(v) })}
            error={errors.rethus}
          />
        )}
        <TextField label="Nombre completo" autoComplete="name" maxLength={100} value={draft.name} onChange={(name) => change({ name })} error={errors.name} />
        <TextField
          label="Celular"
          type="tel"
          autoComplete="tel"
          maxLength={40}
          value={draft.phone}
          onChange={(phone) => change({ phone })}
          error={errors.phone}
        />
        <TextField
          label="Dirección"
          help="Con barrio y ciudad."
          autoComplete="street-address"
          maxLength={200}
          error={errors.address}
          value={draft.address}
          onChange={(address) => change({ address })}
        />
        <TextField
          label="Correo"
          type="email"
          autoComplete="username"
          maxLength={254}
          value={draft.email}
          onChange={(email) => change({ email })}
          error={errors.email}
        />
        <PasswordField
          label="Contraseña"
          help={`Mínimo ${MIN_PASSWORD} caracteres.`}
          autoComplete="new-password"
          value={draft.password}
          onChange={(password) => change({ password })}
          error={errors.password}
        />
        <label className="check">
          <input type="checkbox" checked={draft.acceptsDataPolicy} onChange={(e) => change({ acceptsDataPolicy: e.target.checked })} />
          <span>
            Acepto la{' '}
            <a href={PATHS.dataPolicy} target="_blank" rel="noreferrer">
              política de tratamiento de datos
            </a>
            .
          </span>
        </label>
        {errors.acceptsDataPolicy && <p className="err">{errors.acceptsDataPolicy}</p>}
        {Object.keys(errors).length > 0 && <Notice tone="bad">Revisa los campos marcados.</Notice>}
        {error && <Notice tone="bad">{error}</Notice>}
        <SubmitButton busy={busy}>Crear mi cuenta</SubmitButton>
      </form>
      <button type="button" className="back" onClick={onBack}>
        ← Volver
      </button>
    </Frame>
  )
}
