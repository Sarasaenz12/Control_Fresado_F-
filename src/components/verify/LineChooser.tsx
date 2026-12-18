import { Check, ChevronRight, Lock, Layers } from 'lucide-react'
import type { Order, OrderLine } from '../../models/types'
import { useApp } from '../../store/store'
import { cx } from '../ui'
import { LineBadge, nm, procName } from '../domain'
import { isMillable, lineStatus, validQty } from '../../domain/rules'
import { lineBlockReason } from '../../domain/verification'

/** Paso 1: procedimientos de la orden; los que no se pueden verificar dicen por qué. */
export function LineChooser({ order, onPick }: { order: Order; onPick: (l: OrderLine) => void }) {
  const { s } = useApp()
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-semibold text-ink-2">Selecciona el procedimiento que deseas verificar</p>
      {order.lines.map((l) => {
        const st = lineStatus(s, l)
        const ok = isMillable(s, l)
        const v = validQty(s, l)
        const why = lineBlockReason(s, l)
        return (
          <button
            key={l.id}
            disabled={!ok}
            onClick={() => onPick(l)}
            className={cx(
              'card flex w-full items-center gap-4 p-4 text-left transition',
              ok ? 'hover:border-brand hover:shadow-pop' : 'cursor-not-allowed opacity-60',
            )}
          >
            <span
              className={cx(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                st === 'verificado' ? 'bg-ok-bg text-ok' : ok ? 'bg-brand-50 text-brand' : 'bg-mute-bg text-mute',
              )}
            >
              {st === 'verificado' ? <Check className="h-5 w-5" /> : ok ? <Layers className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {procName(s, l.procedure)}{' '}
                <span className="font-normal text-ink-3">
                  · {l.material ? nm(s.catalogs.materials, l.material) : 'material no indicado'}
                  {l.teeth ? ` · dientes ${l.teeth}` : ''}
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-ink-2">
                {ok ? (
                  <>
                    Autorizadas <b>{l.authorized}</b> · fresadas <b>{v}</b>
                    {l.authorized - v > 0 && (
                      <>
                        {' '}
                        · faltan <b>{l.authorized - v}</b>
                      </>
                    )}
                  </>
                ) : (
                  why
                )}
              </span>
            </span>
            <span className="hidden sm:block">
              <LineBadge s={st} />
            </span>
            {ok && <ChevronRight className="h-5 w-5 text-ink-3" />}
          </button>
        )
      })}
    </div>
  )
}
