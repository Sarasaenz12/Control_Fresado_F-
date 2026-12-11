import React, { createContext, useContext } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './ui'

/** Lugar del encabezado del reporte donde se muestran sus indicadores. */
export const SummarySlot = createContext<HTMLElement | null>(null)

/** Indicadores de un reporte. Dentro de Reportes aparecen en su encabezado, compactos y junto a los filtros. */
export function ReportStats({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 }) {
  const slot = useContext(SummarySlot)
  const grid = (
    <div
      className={cx(
        'grid grid-cols-2 gap-2',
        cols === 3 ? 'md:grid-cols-3' : cols === 5 ? 'md:grid-cols-3 xl:grid-cols-5' : 'md:grid-cols-4',
        '[&>*]:!border-0 [&>*]:!bg-canvas/70 [&>*]:!p-3 [&>*]:!shadow-none [&>*]:!ring-0',
      )}
    >
      {children}
    </div>
  )
  return slot ? createPortal(grid, slot) : grid
}
