import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cx } from './hooks'

export function Toasts({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; tone: 'ok' | 'bad' | 'info' | 'warn'; title: string; body?: string }[]
  onDismiss: (id: string) => void
}) {
  return (
    // Región viva siempre presente: cada aviso nuevo se lee sin cortar lo que se está haciendo.
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-auto md:left-auto md:right-5 md:top-5 md:items-end"
    >
      {toasts.map((t) => {
        const Icon = { ok: CheckCircle2, bad: AlertCircle, info: Info, warn: AlertTriangle }[t.tone]
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-pop anim-in"
          >
            <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', { ok: 'text-ok', bad: 'text-bad', info: 'text-info', warn: 'text-warn' }[t.tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.body && <p className="mt-0.5 text-xs text-ink-2">{t.body}</p>}
            </div>
            <button aria-label="Cerrar aviso" onClick={() => onDismiss(t.id)} className="text-ink-3 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
