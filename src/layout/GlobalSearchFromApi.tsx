import { useEffect, useState, type ElementType } from 'react'
import { ClipboardList, Disc3, User } from 'lucide-react'
import { useIsAdmin } from '../auth/role'
import { errorMessage } from '../components/QueryState'
import { clientSummary, filterClients } from '../domain/clientsApi'
import { discTitle, filterDiscList } from '../domain/discsApi'
import { fdate } from '../domain/labels'
import { EMPTY_ORDER_QUERY, orderListParams } from '../domain/orderListApi'
import { useClientsQuery } from '../services/queries/clients'
import { useDiscsQuery } from '../services/queries/discs'
import { useOrdersQuery } from '../services/queries/orders'
import { NoResults, SearchBox, SearchGroup, type SearchBoxProps } from './SearchBox'

/** Resultados por grupo: si hay más, se sigue escribiendo o se va a la lista. */
const MAX = 6
/** Pausa al escribir antes de preguntar al servidor. */
const DEBOUNCE_MS = 250

/** Búsqueda global: clientes, órdenes (por número o cliente) y discos. */
export function GlobalSearchFromApi(props: SearchBoxProps) {
  // Los discos son de Camila.
  const placeholder = useIsAdmin() ? 'Buscar orden, cliente o disco…' : 'Buscar orden o cliente…'
  return <SearchBox {...props} placeholder={placeholder} results={(q, pick) => <Results q={q.trim()} pick={pick} />} />
}

function useDebounced(value: string) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}

function Results({ q, pick }: { q: string; pick: (to: string) => void }) {
  const settled = useDebounced(q)
  const orders = useOrdersQuery({ ...orderListParams({ ...EMPTY_ORDER_QUERY, text: settled }), limit: MAX })
  const clients = useClientsQuery()
  const discs = useDiscsQuery({}, useIsAdmin())
  const foundClients = filterClients(clients.data ?? [], q).slice(0, MAX)
  const foundDiscs = filterDiscList(discs.data ?? [], { status: 'ALL', q }).slice(0, MAX)
  // Mientras llega la respuesta del texto nuevo, la consulta conserva la anterior: esa no se muestra.
  const searching = settled !== q || orders.isPending || orders.isPlaceholderData || clients.isPending || discs.isLoading
  const foundOrders = settled === q && !orders.isPlaceholderData ? (orders.data?.items ?? []) : []
  const failed = [orders, clients, discs].find((r) => r.isError)
  const none = !foundClients.length && !foundOrders.length && !foundDiscs.length
  return (
    <>
      {foundClients.length > 0 && <SearchGroup>Clientes</SearchGroup>}
      {foundClients.map((c) => (
        <Hit key={c.id} icon={User} title={c.name} sub={clientSummary(c)} onPick={() => pick('/clientes/' + c.id)} />
      ))}
      {foundOrders.length > 0 && <SearchGroup>Órdenes</SearchGroup>}
      {foundOrders.map((o) => (
        <Hit
          key={o.id}
          icon={ClipboardList}
          title={`Orden ${o.number}`}
          sub={`${o.client} · recibida ${fdate(o.receivedAt)}`}
          onPick={() => pick('/ordenes/' + o.id)}
        />
      ))}
      {foundDiscs.length > 0 && <SearchGroup>Discos</SearchGroup>}
      {foundDiscs.map((d) => (
        <Hit key={d.id} icon={Disc3} title={discTitle(d)} sub={d.reference} onPick={() => pick('/discos/' + d.id)} />
      ))}
      {failed ? (
        <p className="px-3 py-2 text-xs text-bad">{errorMessage(failed.error)}</p>
      ) : searching ? (
        <p className="px-3 py-2 text-xs text-ink-3">Buscando…</p>
      ) : (
        none && <NoResults q={q} />
      )}
    </>
  )
}

function Hit({ icon: Icon, title, sub, onPick }: { icon: ElementType; title: string; sub: string; onPick: () => void }) {
  return (
    <button onMouseDown={onPick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-ink-3">{sub}</span>
      </span>
    </button>
  )
}
