import { ClipboardList, Users, Stethoscope, Layers, RotateCcw } from 'lucide-react'
import { Card } from '../ui'
import { VerifBadge, clientName, nm, patientName } from '../domain'
import { ChartCard, SimpleChart } from '../charts'
import { orderStatus } from '../../domain/rules'
import { fdate } from '../../domain/labels'
import { aggregate } from '../../domain/analytics'
import type { AppState, Disc } from '../../models/types'
import type { DiscStats } from '../../domain/discs'

/** Columna lateral de la ficha: procedimientos, órdenes, pacientes, clientes y reprocesos del disco. */
export function DiscRelatedCards({ s, d, st, rel }: { s: AppState; d: Disc; st: DiscStats; rel: { orders: string[]; patients: string[]; clients: string[] } }) {
  const { orders, patients, clients } = rel
  const procData = aggregate(s, 'physical', 'procedimiento', { disc: d.id })
  return (
    <div className="space-y-4">
      <ChartCard title="Procedimientos en este disco" icon={Layers} exportName={`procedimientos_disco_${(d.number ?? 'sin_numero').replace('#', '')}`}>
        <SimpleChart data={procData} type="donut" unit="u." height={230} />
      </ChartCard>
      <Card title="Órdenes asociadas" icon={ClipboardList}>
        {orders.length ? (
          <div className="flex flex-wrap gap-1.5">
            {orders.map((o) => {
              const ord = s.orders.find((x) => x.id === o)!
              return (
                <a
                  key={o}
                  href={'#/ordenes/' + o}
                  className="flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-xs font-semibold hover:border-brand"
                >
                  {o}
                  <VerifBadge s={orderStatus(s, ord)} />
                </a>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-3">Solo registros históricos.</p>
        )}
      </Card>
      <Card title="Pacientes relacionados" icon={Users}>
        <p className="text-sm text-ink-2">{patients.map((p) => patientName(s, p)).join(' · ') || '—'}</p>
      </Card>
      <Card title="Clientes o doctores" icon={Stethoscope}>
        <p className="text-sm text-ink-2">{clients.map((c) => clientName(s, c)).join(' · ') || '—'}</p>
      </Card>
      {st.reps.length > 0 && (
        <Card title="Reprocesos asociados" icon={RotateCcw}>
          {st.reps.map((r) => (
            <p key={r.id} className="text-sm">
              <a href={'#/ordenes/' + r.orderId + '?tab=reprocesos'} className="font-semibold text-brand">
                {r.orderId}
              </a>{' '}
              · {r.qty} u. · {nm(s.catalogs.reasons, r.reason)} · {fdate(r.date)}
            </p>
          ))}
        </Card>
      )}
    </div>
  )
}
