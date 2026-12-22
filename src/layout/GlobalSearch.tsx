import { useMemo } from 'react'
import { ClipboardList, Disc3, FileText } from 'lucide-react'
import { referenceFull } from '../domain/inventory'
import { useApp } from '../store/store'
import { patientName, clientName, VerifBadge } from '../components/domain'
import { orderStatus } from '../domain/rules'
import { globalSearch } from '../domain/shell'
import { NoResults, SearchBox, SearchGroup, type SearchBoxProps } from './SearchBox'

/** Búsqueda global del modo local: órdenes, discos y documentos por revisar. Con el servidor, `GlobalSearchFromApi`. */
export const GlobalSearch = (props: SearchBoxProps) => (
  <SearchBox {...props} placeholder="Buscar orden, paciente, doctor o disco…" results={(q, pick) => <Results q={q} pick={pick} />} />
)

function Results({ q, pick }: { q: string; pick: (to: string) => void }) {
  const { s } = useApp()
  const res = useMemo(() => globalSearch(s, q), [q, s])
  if (!res) return null
  if (!res.orders.length && !res.discs.length && !res.docs.length) return <NoResults q={q} />
  return (
    <>
      {!!res.orders.length && <SearchGroup>Órdenes</SearchGroup>}
      {res.orders.map((o) => (
        <button
          key={o.id}
          onMouseDown={() => pick('/ordenes/' + o.id)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand">
            <ClipboardList className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Orden {o.id}</span>
            <span className="block truncate text-xs text-ink-3">
              {patientName(s, o.patient)} · {clientName(s, o.client)}
            </span>
          </span>
          <VerifBadge s={orderStatus(s, o)} />
        </button>
      ))}
      {!!res.discs.length && <SearchGroup>Discos</SearchGroup>}
      {res.discs.map((d) => (
        <button
          key={d.id}
          onMouseDown={() => pick('/discos/' + d.id)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-100 text-brand">
            <Disc3 className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{d.number ?? 'Pendiente de asignar'}</span>
            <span className="block truncate text-xs text-ink-3">{d.reference ? referenceFull(s, d.reference) : 'Sin referencia'}</span>
          </span>
        </button>
      ))}
      {!!res.docs.length && <SearchGroup>Documentos en revisión</SearchGroup>}
      {res.docs.map((d) => (
        <button
          key={d.id}
          onMouseDown={() => pick('/ordenes/revision/' + d.id)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warn-bg text-warn">
            <FileText className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold">{d.fileName}</span>
        </button>
      ))}
    </>
  )
}
