import { useState } from 'react'
import { Search, X } from 'lucide-react'
import { IconButton } from '../components/ui'
import { Logo } from '../components/domain'
import { AlertsBell } from './AlertsBell'
import { ConnectionIndicator } from './ConnectionIndicator'
import { GlobalSearch } from './GlobalSearch'
import { UserMenu } from './UserMenu'

/** Barra superior: búsqueda global, estado de conexión, avisos y menú del usuario. */
export function Topbar({ onLogout }: { onLogout: () => void }) {
  const [searchOpen, setSearchOpen] = useState(false)
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
        <div className="md:hidden">
          <Logo compact />
        </div>
        <div className="hidden min-w-0 flex-1 md:block">
          <GlobalSearch />
        </div>
        <div className="flex-1 md:hidden" />
        <IconButton icon={Search} label="Buscar" className="md:hidden" onClick={() => setSearchOpen(true)} />
        <ConnectionIndicator />
        <AlertsBell />
        <UserMenu onLogout={onLogout} />
      </div>
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-canvas p-4 anim-in md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <GlobalSearch autoFocus onPick={() => setSearchOpen(false)} />
            </div>
            <IconButton icon={X} label="Cerrar búsqueda" onClick={() => setSearchOpen(false)} />
          </div>
        </div>
      )}
    </header>
  )
}
