import React from 'react'
import { GitCompareArrows } from 'lucide-react'
import { useApp, useRoute } from '../store/store'
import { cx } from '../components/ui'
import { openConflictCount } from '../domain/shell'
import { useNavCounts } from './useNavCounts'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

/** Marco de la app: barra lateral, barra superior, aviso de conflictos y navegación del celular. */
export function Shell({ children, onLogout }: { children: React.ReactNode; onLogout: () => void }) {
  const { s } = useApp()
  const { path } = useRoute()
  const collapsed = s.settings.sidebarCollapsed
  const counts = useNavCounts()
  const openConflicts = openConflictCount(s)

  return (
    <div className="min-h-full">
      <Sidebar path={path} counts={counts} />

      <div className={cx('flex min-h-full flex-col transition-[padding] duration-200', collapsed ? 'md:pl-[72px]' : 'md:pl-[248px]')}>
        <Topbar onLogout={onLogout} />
        {openConflicts > 0 && !path.startsWith('/conflictos') && (
          <a href="#/conflictos" className="no-print mx-4 mt-3 flex items-center gap-3 rounded-xl bg-warn-bg px-4 py-2.5 text-sm text-warn sm:mx-6">
            <GitCompareArrows className="h-4 w-4" />
            <span className="flex-1">
              <b>{openConflicts} conflicto(s)</b> entre la información local y la remota requieren revisión.
            </span>
            <span className="font-semibold underline">Revisar</span>
          </a>
        )}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10">{children}</main>
      </div>

      <MobileNav path={path} counts={counts} onLogout={onLogout} />
    </div>
  )
}
