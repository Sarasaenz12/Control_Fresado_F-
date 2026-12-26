// ===== Qué filas se ven de una lista paginada por el servidor, y sus flechas =====
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './ui'
import { pageInfo } from '../domain/orderListApi'

export function PageBar({ total, page, noun, onPage }: { total: number; page: number; noun: string; onPage: (page: number) => void }) {
  const p = pageInfo(total, page)
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-2 text-xs text-ink-3">
      <span>
        {p.first}–{p.last} de {total} {noun}
      </span>
      {p.pages > 1 && (
        <span className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} aria-label="Página anterior" disabled={!p.hasPrev} onClick={() => onPage(page - 1)} />
          Página {page + 1} de {p.pages}
          <Button size="sm" variant="ghost" icon={ChevronRight} aria-label="Página siguiente" disabled={!p.hasNext} onClick={() => onPage(page + 1)} />
        </span>
      )}
    </div>
  )
}
