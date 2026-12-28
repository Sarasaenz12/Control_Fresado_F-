import type { ReactNode } from 'react'
import { PATHS, useStartAtTop } from '../router'
import '../account.css'

/** El marco de todas las páginas de la cuenta: logo, tarjeta y pie. */
export function Frame({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  useStartAtTop()
  return (
    <main className="account">
      <a className="logo" href={PATHS.home}>
        <img src="/imagenes/vantia-logo.png" alt="VANTIA · Laboratorio Dental Digital" />
      </a>
      <section className="card" aria-labelledby="title">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 id="title">{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </section>
      <p className="foot">
        VANTIA · Laboratorio Dental Digital · <a href={PATHS.dataPolicy}>Datos y cookies</a>
      </p>
    </main>
  )
}
