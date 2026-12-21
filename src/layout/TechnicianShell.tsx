// ===== Marco del laboratorio (Edgar) =====
// Edgar solo ve el tablero de producción (P7): sin menú, búsqueda, avisos ni datos del almacén local; solo el logo,
// su nombre y cerrar sesión. Pensado para el celular primero.
import React from 'react'
import { LogOut } from 'lucide-react'
import { Button } from '../components/ui'
import { Logo } from '../components/domain'

export function TechnicianShell({ name, onLogout, children }: { name: string; onLogout: () => void; children: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="no-print sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <Logo compact />
          <span className="flex-1 truncate text-right text-sm font-semibold">{name}</span>
          <Button size="sm" variant="ghost" icon={LogOut} onClick={onLogout}>
            Cerrar sesión
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-5 sm:px-6">{children}</main>
    </div>
  )
}
