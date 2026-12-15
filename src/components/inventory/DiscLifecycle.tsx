import { PackagePlus, Hash, AlertTriangle, CalendarCheck, Flag, PackageCheck } from 'lucide-react'
import type { Disc } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, cx } from '../ui'
import { nm } from '../domain'
import { DISC_STATUS_LABEL, PENDING_NUMBER, daysBetween } from '../../domain/inventory'
import { fdate, today } from '../../domain/labels'

// ---------- Línea de tiempo visual del ciclo del disco ----------
export function DiscLifecycle({ d }: { d: Disc }) {
  const { s } = useApp()
  const storeDays = daysBetween(d.receivedAt, d.deliveredAt ?? (d.status === 'disponible' ? today() : undefined))
  const useDays = daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? today() : undefined))
  const final = d.status === 'retirado' || d.status === 'eliminado'
  const steps = [
    {
      icon: PackagePlus,
      title: 'Ingreso',
      date: d.receivedAt,
      sub: d.origin === 'ingreso' ? (d.supplier ? `Proveedor ${nm(s.catalogs.suppliers, d.supplier)}` : 'Ingreso registrado') : 'Ingreso no documentado',
      done: !!d.receivedAt,
      muted: d.origin !== 'ingreso',
    },
    { icon: Hash, title: 'Número de disco', date: undefined, sub: d.number ?? PENDING_NUMBER, done: !!d.number },
    {
      icon: PackageCheck,
      title: 'Entrega',
      date: d.deliveredAt,
      sub: d.deliveredTo
        ? `A ${d.deliveredTo}${d.area ? ' · ' + nm(s.catalogs.areas, d.area) : ''}`
        : d.status === 'disponible'
          ? 'En inventario'
          : 'Fecha no registrada',
      done: d.status !== 'disponible',
    },
    {
      icon: final ? Flag : CalendarCheck,
      title: final ? DISC_STATUS_LABEL[d.status] : 'Fin de utilización',
      date: d.finishedAt,
      sub: final ? (d.retireReason ? nm(s.catalogs.retireReasons, d.retireReason) : 'Sin motivo') : d.status === 'en_uso' ? 'En utilización' : 'Pendiente',
      done: final,
    },
  ]
  return (
    <div>
      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((st, i) => (
          <li key={st.title} className="relative">
            {i < steps.length - 1 && (
              <span
                className={cx(
                  'absolute left-[18px] top-9 h-[calc(100%-20px)] w-0.5 sm:left-9 sm:top-[18px] sm:h-0.5 sm:w-[calc(100%-24px)]',
                  steps[i + 1].done ? 'bg-brand' : 'bg-line',
                )}
              />
            )}
            <div className="relative flex gap-3 sm:flex-col sm:gap-2">
              <span
                className={cx(
                  'z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  st.done ? 'bg-brand text-white' : 'border-2 border-dashed border-line bg-surface text-ink-3',
                )}
              >
                <st.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">{st.title}</p>
                <p className="text-xs text-ink-2">{st.date ? fdate(st.date) : st.title === 'Número de disco' ? '' : '—'}</p>
                <p className={cx('text-xs', st.muted || !st.done ? 'text-ink-3' : 'text-ink-2')}>{st.sub}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {storeDays !== null && (
          <Badge tone="mute">
            En inventario: {storeDays} días{d.status === 'disponible' ? ' (hasta hoy)' : ''}
          </Badge>
        )}
        {useDays !== null ? (
          <Badge tone="brand">
            Utilización: {useDays} días{d.status === 'en_uso' ? ' (en curso)' : ''}
          </Badge>
        ) : (
          d.status !== 'disponible' && <Badge tone="mute">Duración de utilización: sin fechas suficientes</Badge>
        )}
        <span className="flex items-center gap-1 text-ink-3">
          <AlertTriangle className="h-3 w-3" />
          No se estima desgaste ni capacidad restante: no hay información suficiente para calcularlos.
        </span>
      </div>
    </div>
  )
}
