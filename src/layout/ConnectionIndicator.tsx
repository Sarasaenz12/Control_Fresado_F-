import { useState } from 'react'
import { Wifi, WifiOff, RefreshCw, CloudUpload } from 'lucide-react'
import { useApp } from '../store/store'
import { cx, Toggle, Badge } from '../components/ui'
import { relTime } from '../domain/labels'
import { connectionState, pendingSyncCount } from '../domain/shell'

/** Indicador de conexión: solo aparece sin conexión, con cambios pendientes o sincronizando. */
export function ConnectionIndicator() {
  const { s, connection, syncing, act } = useApp()
  const [open, setOpen] = useState(false)
  const pending = pendingSyncCount(s)
  const state = connectionState(connection, syncing, pending)
  const cfg = {
    online: { label: 'En línea', icon: Wifi, cls: 'text-ok bg-ok-bg' },
    offline: { label: 'Sin conexión', icon: WifiOff, cls: 'text-mute bg-mute-bg' },
    pending: { label: `${pending} cambios pendientes`, icon: CloudUpload, cls: 'text-warn bg-warn-bg' },
    syncing: { label: 'Sincronizando', icon: RefreshCw, cls: 'text-info bg-info-bg' },
  }[state]
  if (state === 'online') return null
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cx('flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold', cfg.cls)}
        aria-label={`Estado de conexión: ${cfg.label}`}
      >
        <cfg.icon className={cx('h-3.5 w-3.5', state === 'syncing' && 'animate-spin')} />
        <span className="hidden sm:inline">{cfg.label}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" role="presentation" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-20 w-72 rounded-2xl border border-line bg-surface p-4 shadow-pop anim-in">
            <p className="text-sm font-semibold">Estado de conexión</p>
            <p className="mt-1 text-xs text-ink-2">Última sincronización con fuentes externas {relTime(s.lastSync)}.</p>
            {pending > 0 && (
              <p className="mt-2 rounded-lg bg-warn-bg px-2.5 py-1.5 text-xs text-warn">
                {pending} registro(s) guardados en el dispositivo esperando conexión.
              </p>
            )}
            <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas px-3 py-2.5">
              <div>
                <p className="text-xs font-semibold">Simular conexión</p>
                <p className="text-[11px] text-ink-3">Opción de demostración</p>
              </div>
              <Toggle
                checked={connection !== 'offline'}
                label="Simular conexión"
                onChange={(v) => {
                  void act.setOnline(v)
                  setOpen(false)
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-ink-3">
              <span>Simular conflicto al reconectar</span>
              <Toggle
                checked={s.settings.demo.conflictOnReconnect}
                onChange={(v) => act.updateSettings({ demo: { conflictOnReconnect: v } })}
                label="Simular conflicto"
              />
            </div>
            <Badge tone="brand" className="mt-3">
              Sin notificaciones push
            </Badge>
          </div>
        </>
      )}
    </div>
  )
}
