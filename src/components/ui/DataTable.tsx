import React, { useEffect, useState } from 'react'
import { activateOnKey } from '../focus'
import { cx } from './hooks'
import { Empty } from './display'
import { Pager } from './navigation'

/** Tabla responsive: en celular se transforma en tarjetas. */
export function DataTable<T>({
  rows,
  columns,
  onRow,
  mobileCard,
  empty,
  rowKey,
  pageSize = 15,
}: {
  rows: T[]
  columns: { key: string; label: string; render: (r: T) => React.ReactNode; className?: string; align?: 'right' }[]
  onRow?: (r: T) => void
  mobileCard: (r: T) => React.ReactNode
  empty?: React.ReactNode
  rowKey: (r: T) => string
  pageSize?: number
}) {
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [rows.length])
  const view = rows.slice(page * pageSize, page * pageSize + pageSize)
  if (!rows.length) return <>{empty ?? <Empty title="Sin resultados" body="Ajusta los filtros o la búsqueda." />}</>
  return (
    <div>
      {/* Enfocable: con el teclado se recorre de lado una tabla más ancha que la pantalla (WCAG 2.1.1). */}
      <div tabIndex={0} className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead className="border-b border-line bg-canvas/60">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cx('th', c.align === 'right' && 'text-right', c.className)}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {view.map((r) => (
              <tr key={rowKey(r)} onClick={() => onRow?.(r)} className={cx('transition', onRow && 'cursor-pointer hover:bg-brand-50/50')}>
                {columns.map((c) => (
                  <td key={c.key} className={cx('td', c.align === 'right' && 'text-right tabular-nums', c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-line/70 md:hidden">
        {view.map((r) => (
          <div
            key={rowKey(r)}
            role={onRow ? 'button' : undefined}
            tabIndex={onRow ? 0 : undefined}
            onClick={() => onRow?.(r)}
            onKeyDown={onRow ? activateOnKey(() => onRow(r)) : undefined}
            className={cx('px-4 py-3.5', onRow && 'active:bg-canvas')}
          >
            {mobileCard(r)}
          </div>
        ))}
      </div>
      <Pager page={page} total={rows.length} pageSize={pageSize} onPage={setPage} />
    </div>
  )
}
