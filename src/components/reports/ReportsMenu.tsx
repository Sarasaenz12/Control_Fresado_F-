import React from 'react'
import { PieChart } from 'lucide-react'
import type { ChartConfig } from '../../models/types'
import { cx } from '../ui'
import { GROUPS, REPORTS } from './catalog'

/** Menú de reportes: lista desplegable en celular y menú lateral por grupos en computador; incluye las gráficas propias. */
export function ReportsMenu({ value, onChange, charts }: { value: string; onChange: (r: string) => void; charts: ChartConfig[] }) {
  const r = value
  const setR = onChange
  return (
    <>
      <label className="no-print block lg:hidden">
        <span className="label">Reporte</span>
        <select className="input" value={r} onChange={(e) => setR(e.target.value)}>
          {GROUPS.map((gr) => (
            <optgroup key={gr} label={gr}>
              {REPORTS.filter((x) => x.group === gr).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </optgroup>
          ))}
          {charts.length > 0 && (
            <optgroup label="Mis gráficas">
              {charts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <nav className="no-print hidden min-w-0 lg:block">
        <div className="space-y-0.5">
          {REPORTS.map((x, i) => (
            <React.Fragment key={x.id}>
              {(i === 0 || REPORTS[i - 1].group !== x.group) && (
                <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3 first:pt-0">{x.group}</p>
              )}
              <button
                onClick={() => setR(x.id)}
                className={cx(
                  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition',
                  r === x.id ? 'bg-brand text-white' : 'text-ink-2 hover:bg-canvas',
                )}
              >
                <x.icon className="h-4 w-4" />
                {x.label}
              </button>
            </React.Fragment>
          ))}
          {charts.length > 0 && <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">Mis gráficas</p>}
          {charts.map((c) => (
            <button
              key={c.id}
              onClick={() => setR(c.id)}
              className={cx(
                'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition',
                r === c.id ? 'bg-brand text-white' : 'text-ink-2 hover:bg-canvas',
              )}
            >
              <PieChart className="h-4 w-4 shrink-0" />
              <span className="truncate">{c.name}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}
