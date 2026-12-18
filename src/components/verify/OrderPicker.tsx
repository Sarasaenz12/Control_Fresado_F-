import { useMemo, useState } from 'react'
import { useApp } from '../../store/store'
import { Empty, SearchInput } from '../ui'
import { VerifBadge, patientName } from '../domain'
import { orderStatus } from '../../domain/rules'
import { verifiableOrders } from '../../domain/verification'

/** Elegir la orden a verificar cuando se entra sin una. */
export function OrderPicker() {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const list = useMemo(() => verifiableOrders(s, q), [s, q])
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 text-xl font-semibold">Selecciona una orden para verificar</h1>
      <SearchInput value={q} onChange={setQ} placeholder="Número de orden o paciente" autoFocus />
      <div className="mt-3 space-y-2">
        {list.length ? (
          list.map((o) => (
            <a key={o.id} href={`#/ordenes/${o.id}/verificar`} className="card flex items-center gap-3 p-3 hover:border-brand">
              <b className="text-brand">{o.id}</b>
              <span className="flex-1 text-sm">{patientName(s, o.patient)}</span>
              <VerifBadge s={orderStatus(s, o)} />
            </a>
          ))
        ) : (
          <Empty title="No hay órdenes por verificar" />
        )}
      </div>
    </div>
  )
}
