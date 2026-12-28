import { Frame } from './components/Frame'
import { Account } from './pages/Account'
import { ConfirmEmail } from './pages/ConfirmEmail'
import { DataPolicy } from './pages/DataPolicy'
import { ForgotPassword } from './pages/ForgotPassword'
import { Register } from './pages/Register'
import { ResetPassword } from './pages/ResetPassword'
import { SignIn } from './pages/SignIn'
import { useRoute } from './router'
import { useSession } from './session/SessionProvider'

/** Qué página toca según la dirección y si ya entró. */
export function App() {
  const { page, param } = useRoute()
  const { status, profile, retry } = useSession()
  if (page === 'datos') return <DataPolicy />
  if (page === 'nueva-clave') return <ResetPassword key={param} token={param} />
  if (page === 'olvide-mi-clave') return <ForgotPassword />
  if (status === 'loading') return <Frame title="Abriendo tu catálogo…" />
  if (status === 'offline') {
    return (
      <Frame title="Sin conexión" lead="No pudimos comunicarnos con VANTIA. Si ya habías entrado, tu sesión sigue abierta.">
        <button type="button" className="btn" onClick={retry}>
          Intentar de nuevo
        </button>
      </Frame>
    )
  }
  const confirming = page === 'confirmar'
  if (profile) return confirming ? <ConfirmEmail key={param} token={param} profile={profile} /> : <Account profile={profile} />
  if (page === 'crear-cuenta') return <Register />
  return <SignIn reason={confirming ? 'Entra a tu cuenta para confirmar tu correo.' : undefined} />
}
