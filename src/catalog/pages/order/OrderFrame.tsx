import type { ReactNode } from 'react'
import { PATHS, useStartAtTop } from '../../router'
import '../../order.css'

interface OrderFrameProps {
  eyebrow: string
  title: string
  lead?: ReactNode
  back: { href: string; label: string }
  children?: ReactNode
}

/** El marco de las páginas del pedido. */
export function OrderFrame({ eyebrow, title, lead, back, children }: OrderFrameProps) {
  useStartAtTop()
  return (
    <main className="order">
      <header>
        <a className="logo" href={PATHS.home}>
          <img src="/imagenes/vantia-logo.png" alt="VANTIA · Laboratorio Dental Digital" />
        </a>
        <a className="back" href={back.href}>
          ← {back.label}
        </a>
      </header>
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
      <p className="foot">
        VANTIA · Laboratorio Dental Digital · <a href={PATHS.dataPolicy}>Datos y cookies</a>
      </p>
    </main>
  )
}
