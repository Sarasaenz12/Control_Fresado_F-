import { useEffect, useState } from 'react'
import { LogOut, MoreHorizontal, X } from 'lucide-react'
import { cx, IconButton } from '../components/ui'
import { Logo } from '../components/domain'
import { isActive } from '../domain/shell'
import { useRole } from '../auth/role'
import { mobileTabsFor, navFor } from './nav'

/** Navegación del celular: barra inferior y hoja «Más» con todas las secciones y cerrar sesión. */
export function MobileNav({ path, counts, onLogout }: { path: string; counts: Record<string, number>; onLogout: () => void }) {
  const role = useRole()
  const tabs = mobileTabsFor(role)
  const [more, setMore] = useState(false)
  useEffect(() => setMore(false), [path])
  return (
    <>
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur pb-safe md:hidden">
        {/* Una columna por acceso y otra para «Más». */}
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          {tabs.map((it) => {
            const active = isActive(path, it.to)
            return (
              <a
                key={it.to}
                href={'#' + it.to}
                className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', active ? 'text-brand' : 'text-ink-3')}
              >
                <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', active && 'bg-accent-100 text-accent-600')}>
                  <it.icon className="h-5 w-5" />
                </span>
                {it.label}
              </a>
            )
          })}
          <button
            onClick={() => setMore(true)}
            className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', more ? 'text-brand' : 'text-ink-3')}
          >
            <span className="relative flex h-8 w-12 items-center justify-center rounded-full">
              <MoreHorizontal className="h-5 w-5" />
              {counts['/discrepancias'] > 0 && <span className="absolute right-2.5 top-1 h-2 w-2 rounded-full bg-bad" />}
            </span>
            Más
          </button>
        </div>
      </nav>
      {more && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-ink/30 anim-in" role="presentation" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-surface p-4 pb-safe shadow-pop anim-up">
            <div className="mb-3 flex items-center justify-between">
              <Logo />
              <IconButton icon={X} label="Cerrar" onClick={() => setMore(false)} />
            </div>
            {navFor(role).map((g) => (
              <div key={g.section} className="mb-3">
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">{g.section}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.items.map((it) => (
                    <a
                      key={it.to}
                      href={'#' + it.to}
                      className={cx(
                        'relative flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold',
                        isActive(path, it.to) ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2',
                      )}
                    >
                      <it.icon className="h-5 w-5" />
                      {it.label}
                      {!!counts[it.to] && <span className="absolute right-2 top-2 rounded-full bg-bad px-1.5 text-[10px] text-white">{counts[it.to]}</span>}
                    </a>
                  ))}
                </div>
              </div>
            ))}
            <button
              onClick={onLogout}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-semibold text-bad"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </>
  )
}
