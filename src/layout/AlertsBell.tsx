import { referenceFull } from '../domain/inventory'
import { go, useApp } from '../store/store'
import { cx } from '../components/ui'
import { restockAlerts } from '../domain/shell'
import { BellPopover } from './BellPopover'

/** Avisos de inventario del modo local; con el servidor, `AlertsBellFromApi`. */
export function AlertsBell() {
  const { s } = useApp()
  const { list, out } = restockAlerts(s)
  return (
    <BellPopover count={list.length} urgent={out > 0} label="Avisos de inventario">
      {(close) => {
        const goTo = (path: string) => {
          close()
          go(path)
        }
        return (
          <>
            <div className="px-3 py-2">
              <p className="text-sm font-semibold">Avisos de inventario</p>
              <p className="text-xs text-ink-3">{list.length ? `${out} agotada(s) · ${list.length - out} con stock bajo` : 'Todo en orden'}</p>
            </div>
            {list.length === 0 ? (
              <p className="px-3 pb-3 text-sm text-ink-2">Todas las referencias tienen existencias por encima del mínimo.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto">
                {list.map(({ r, qty, min, state }) => (
                  <div key={r.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas">
                    <span className={cx('h-2 w-2 shrink-0 rounded-full', state === 'agotado' ? 'bg-bad' : 'bg-warn')} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{referenceFull(s, r.id)}</p>
                      <p className="text-xs text-ink-3">
                        {state === 'agotado' ? 'Agotada' : 'Stock bajo'} · {qty} disponible(s) · mínimo {min}
                      </p>
                    </div>
                    <button
                      onClick={() => goTo('/inventario?ingreso=' + r.id)}
                      className="shrink-0 rounded-lg border border-line px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-surface hover:text-ink"
                    >
                      Ingreso
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-1 border-t border-line pt-1">
              <button
                onClick={() => goTo('/inventario?estado=reponer')}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-accent-600 hover:bg-canvas"
              >
                Ver todo en Inventario
              </button>
            </div>
          </>
        )
      }}
    </BellPopover>
  )
}
