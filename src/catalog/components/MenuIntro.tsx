import { CartLink } from './CartLink'
import { AccountIcon } from './icons'
import { countLabel, type Menu } from '../domain/menus'
import { PATHS } from '../router'

interface MenuIntroProps {
  menu: Menu
  signedIn: boolean
  /** Quien mira puede pedir: se le muestra su carrito. */
  ordering: boolean
  /** Nulo mientras cargan los productos. */
  total: number | null
}

/** Cabecera, presentación y mensajes de marca. */
export function MenuIntro({ menu, signedIn, ordering, total }: MenuIntroProps) {
  const patients = menu.kind === 'PATIENTS'
  return (
    <>
      <header className="bar">
        <a className="logo" href={PATHS.home}>
          <img src="/imagenes/vantia-logo.png" alt="VANTIA · Laboratorio Dental Digital" />
        </a>
        <div className="acts">
          <span className="pill">{menu.pill}</span>
          {!signedIn && (
            <a className="enter" href={PATHS.signIn()}>
              Entrar
            </a>
          )}
          {signedIn && patients && (
            <a className="enter" href={PATHS.home}>
              Volver a mi catálogo
            </a>
          )}
          {ordering && <CartLink />}
          {signedIn && !patients && (
            <a className="round" href={PATHS.account} aria-label="Mi cuenta" title="Mi cuenta">
              <AccountIcon />
            </a>
          )}
        </div>
      </header>
      <section className="hero">
        <div className="eyebrow">{menu.eyebrow}</div>
        <h1>{menu.title}</h1>
        <p className="intro">{menu.intro}</p>
        <p className="muted">{[total !== null && countLabel(menu, total), menu.about].filter(Boolean).join(' · ')}</p>
        {menu.remark && <p className="muted">{menu.remark}</p>}
        {menu.kind === 'DOCTOR' && (
          <p className="pac-line">
            ¿Quieres mostrárselo a tus pacientes? <a href={PATHS.patients()}>Haz clic aquí</a>
          </p>
        )}
        {!signedIn && (
          <p className="pac-line">
            ¿Eres odontólogo o técnico dental? <a href={PATHS.signIn()}>Entra y mira tus precios</a>
          </p>
        )}
      </section>
      <div className="pillars">
        {menu.pillars.map((text) => (
          <span key={text}>{text}</span>
        ))}
      </div>
    </>
  )
}
