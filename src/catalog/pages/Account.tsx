import { useState } from 'react'
import { Frame } from '../components/Frame'
import { Notice, SubmitButton, TextField } from '../components/fields'
import { useSubmit } from '../components/useSubmit'
import { CLIENT_TYPE_LABEL, profileErrors, toProfileDraft, type ClientProfile, type ProfileDraft } from '../domain/account'
import { PATHS } from '../router'
import { useSession } from '../session/SessionProvider'
import { ResendConfirmation } from './ResendConfirmation'

export function Account({ profile }: { profile: ClientProfile }) {
  const { service, setProfile, signOut } = useSession()
  const { busy, error, run } = useSubmit()
  const [draft, setDraft] = useState(() => toProfileDraft(profile))
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const errors = submitted ? profileErrors(draft) : {}
  const change = (patch: Partial<ProfileDraft>) => {
    setSaved(false)
    setDraft((d) => ({ ...d, ...patch }))
  }
  const submit = () => {
    setSubmitted(true)
    if (Object.keys(profileErrors(draft)).length > 0) return
    void run(async () => {
      const next = await service.updateProfile(draft)
      setProfile(next)
      setDraft(toProfileDraft(next))
      setSaved(true)
    })
  }
  const facts: [string, string | null][] = [
    ['Correo', profile.email],
    ['Cliente', CLIENT_TYPE_LABEL[profile.type]],
    ...(profile.type === 'DOCTOR' ? ([['ReTHUS', profile.rethus]] as [string, string | null][]) : []),
  ]
  return (
    <Frame eyebrow="Mi cuenta" title={`Hola, ${profile.name}`}>
      <nav className="tiles" aria-label="Mi cuenta">
        <a href={PATHS.myOrders}>
          <strong>Mis pedidos</strong>
          <span>Cómo va cada uno</span>
        </a>
        <a href={PATHS.myPayments}>
          <strong>Mis pagos</strong>
          <span>Lo pagado y lo que debes</span>
        </a>
      </nav>
      <a className="btn" href={PATHS.home}>
        Ver los productos
      </a>
      {!profile.emailVerified && <ResendConfirmation email={profile.email} />}
      <dl className="facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <p className="help">Si alguno de estos datos está mal, escríbele a VANTIA para corregirlo.</p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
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
        {error && <Notice tone="bad">{error}</Notice>}
        {saved && <Notice tone="ok">Datos guardados.</Notice>}
        <SubmitButton busy={busy}>Guardar cambios</SubmitButton>
      </form>
      <button type="button" className="back" onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </Frame>
  )
}
