import { ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useApp } from '../store/store'
import { cx } from '../components/ui'
import { Logo } from '../components/domain'
import { isActive } from '../domain/shell'
import { useRole } from '../auth/role'
import { navFor } from './nav'

/** Barra lateral (computador y tablet): secciones, contadores y botón para colapsarla. */
export function Sidebar({ path, counts }: { path: string; counts: Record<string, number> }) {
  const { s, act } = useApp()
  const role = useRole()
  const collapsed = s.settings.sidebarCollapsed
  return (
    <aside
      className={cx(
        'no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 md:flex',
        collapsed ? 'w-[72px]' : 'w-[248px]',
      )}
    >
      <div className={cx('flex h-16 items-center', collapsed ? 'justify-center' : 'px-5')}>
        <Logo compact={collapsed} />
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {navFor(role).map((g) => (
          <div key={g.section} className="mt-4 first:mt-1">
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">{g.section}</p>
            ) : (
              <div className="mx-3 mb-2 h-px bg-line" />
            )}
            {g.items.map((it) => {
              const active = isActive(path, it.to)
              const c = counts[it.to]
              return (
                <a
                  key={it.to}
                  href={'#' + it.to}
                  title={collapsed ? it.label : undefined}
                  className={cx(
                    'group relative mb-0.5 flex h-10 items-center gap-3 rounded-xl text-sm font-medium transition',
                    collapsed ? 'justify-center' : 'px-3',
                    active ? 'bg-brand text-white shadow-sm' : 'text-ink-2 hover:bg-canvas hover:text-ink',
                  )}
                >
                  <it.icon className={cx('h-[18px] w-[18px] shrink-0', active && 'text-[#A99CF8]')} />
                  {!collapsed && <span className="flex-1">{it.label}</span>}
                  {!!c &&
                    (collapsed ? (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-bad" />
                    ) : (
                      <span className={cx('rounded-full px-1.5 text-[10px] font-bold', active ? 'bg-accent text-white' : 'bg-bad-bg text-bad')}>{c}</span>
                    ))}
                </a>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <button
          onClick={() => act.updateSettings({ sidebarCollapsed: !collapsed })}
          className={cx('flex h-9 w-full items-center gap-2 rounded-xl text-xs font-medium text-ink-2 hover:bg-canvas', collapsed ? 'justify-center' : 'px-3')}
          // El nombre coincide con el texto visible (WCAG 2.5.3); colapsado solo se ve el icono.
          aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
        >
          {collapsed ? (
            <ChevronsRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronsLeft className="h-4 w-4" />
              Colapsar menú
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
