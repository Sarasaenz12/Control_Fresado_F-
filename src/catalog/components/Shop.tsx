import type { ReactNode } from 'react'
import { PATHS } from '../router'

/** El marco de los productos: logo, entrada a la cuenta y pie. */
export function Shop({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  return (
    <div className="shop">
      <header className="bar">
        <a className="logo" href={PATHS.home}>
          <img src="/imagenes/vantia-logo.png" alt="VANTIA · Laboratorio Dental Digital" />
        </a>
        <a className="pill" href={signedIn ? PATHS.account : PATHS.signIn()}>
          {signedIn ? 'Mi cuenta' : 'Entrar'}
        </a>
      </header>
      <main>{children}</main>
      <p className="foot">
        Las imágenes son ilustrativas. La elección del material y la indicación clínica corresponden al profesional tratante.
        <br />
        VANTIA · Laboratorio Dental Digital · <a href={PATHS.dataPolicy}>Datos y cookies</a>
      </p>
    </div>
  )
}
