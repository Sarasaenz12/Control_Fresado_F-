import type { ReactNode } from 'react'
import { PATHS } from '../router'

/** El marco de todas las páginas de la cuenta: logo, tarjeta y pie. */
export function Frame({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <main className="wrap">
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
