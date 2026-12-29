import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { focusOnMount } from '../focus'
import { cx } from './hooks'
import { Button, IconButton } from './Button'
import { Field } from './forms'

/** Modales abiertos a la vez: el scroll de la página se bloquea mientras haya alguno. */
let openModals = 0

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Tab y Shift+Tab dan la vuelta dentro del diálogo: el foco no se va a la página que queda detrás (WCAG 2.4.3). */
function keepFocusInside(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Tab') return
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)]
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  subtitle?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  // Al abrir, el foco entra al diálogo (si un campo no lo pidió ya); al cerrar, vuelve a lo que lo abrió.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    if (panel.current && !panel.current.contains(document.activeElement)) panel.current.focus()
    return () => {
      if (opener?.isConnected) opener.focus()
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    openModals++
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', on)
      openModals = Math.max(0, openModals - 1)
      if (!openModals) document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-5xl' }[size]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] anim-in" role="presentation" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        onKeyDown={keepFocusInside}
        className={cx(
          'relative flex max-h-[92dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-pop outline-none anim-up sm:rounded-2xl sm:anim-in',
          w,
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" />
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Cerrar" onClick={onClose} className="-mr-2 -mt-1" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** Confirmación de acción sensible; opcionalmente exige un motivo. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = 'Confirmar',
  danger,
  requireReason,
  reasonLabel = 'Motivo del cambio',
}: {
  open: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  title: string
  body?: React.ReactNode
  confirmLabel?: string
  danger?: boolean
  requireReason?: boolean
  reasonLabel?: string
}) {
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setReason('')
      setErr('')
    }
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              if (requireReason && reason.trim().length < 5) {
                setErr('Describe el motivo (mínimo 5 caracteres).')
                return
              }
              onConfirm(reason.trim())
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {body && <div className="text-sm text-ink-2">{body}</div>}
      {requireReason && (
        <Field label={reasonLabel} error={err} className="mt-4" required>
          <textarea
            ref={focusOnMount}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="input h-auto py-2"
            placeholder="Ej.: Se digitó el disco equivocado al verificar."
          />
        </Field>
      )}
    </Modal>
  )
}
