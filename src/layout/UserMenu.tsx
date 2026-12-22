import { useState } from 'react'
import { LogOut, WifiOff, User, ChevronDown } from 'lucide-react'
import { useApp } from '../store/store'
import { Toggle } from '../components/ui'
import { useIsAdmin, useSessionUser } from '../auth/role'
import { greeting, initials } from '../domain/shell'

/** Menú del usuario: perfil, simular sin conexión (demostración) y cerrar sesión. */
export function UserMenu({ onLogout }: { onLogout: () => void }) {
  const { s, connection, act } = useApp()
  const isAdmin = useIsAdmin()
  const profile = useSessionUser() ?? s.settings.profile
  const [menu, setMenu] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setMenu(!menu)}
        className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-surface"
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">{initials(profile.name)}</span>
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-sm font-semibold">{profile.name.split(' ')[0]}</span>
          <span className="block text-[11px] text-ink-3">{greeting(new Date().getHours())}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-ink-3 lg:block" />
      </button>
      {menu && (
        <>
          <div className="fixed inset-0 z-10" role="presentation" onClick={() => setMenu(false)} />
          <div role="menu" className="absolute right-0 top-12 z-20 w-64 rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in">
            <div className="px-3 py-2">
              <p className="text-sm font-semibold">{profile.name}</p>
              <p className="text-xs text-ink-3">{profile.email}</p>
            </div>
            <div className="my-1 h-px bg-line" />
            {isAdmin && (
              <a href="#/configuracion" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
                <User className="h-4 w-4" />
                Perfil y configuración
              </a>
            )}
            {isAdmin && (
              <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm">
                <span className="flex items-center gap-2">
                  <WifiOff className="h-4 w-4" />
                  <span className="leading-tight">
                    Simular sin conexión<span className="block text-[11px] text-ink-3">Opción de demostración</span>
                  </span>
                </span>
                <Toggle
                  checked={connection === 'offline'}
                  label="Simular sin conexión"
                  onChange={(v) => {
                    void act.setOnline(!v)
                    setMenu(false)
                  }}
                />
              </div>
            )}
            <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-bad hover:bg-bad-bg">
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </>
      )}
    </div>
  )
}
