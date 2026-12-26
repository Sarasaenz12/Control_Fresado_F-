// ===== Discos por referencia, desde el servidor =====
// Cada referencia creada es una fila que se abre: adentro están sus discos numerados, y cada disco abre su ficha.
// Al buscar o filtrar, lo que coincide sale ya abierto.
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Badge, SearchInput, Segmented, cx } from '../ui'
import { QueryState } from '../QueryState'
import {
  DISC_STATUS_API_LABEL,
  DISC_STATUS_API_TONE,
  discListCounts,
  discTitle,
  groupDiscs,
  type DiscGroup,
  type DiscListFilter,
  type DiscListStatus,
} from '../../domain/discsApi'
import { plural } from '../../domain/labels'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'
import { useReferencesQuery } from '../../services/queries/inventory'

const STATUS_OPTIONS: [DiscListStatus, string][] = [
  ['ALL', 'Todos'],
  ['IN_USE', 'En uso'],
  ['AVAILABLE', 'Disponibles'],
  ['RETIRED', 'Retirados'],
]

export function DiscListFromApi() {
  const query = useDiscsQuery({})
  const references = useReferencesQuery()
  const [f, setF] = useState<DiscListFilter>({ status: 'ALL', q: '' })
  const counts = discListCounts(query.data ?? [])
  const filtering = f.status !== 'ALL' || f.q.trim() !== ''
  const groups = groupDiscs(query.data ?? [], references.data ?? [], f)
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
        <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Número (#228), medida, color o marca…" className="flex-1" />
        <Segmented
          size="sm"
          value={f.status}
          onChange={(status) => setF({ ...f, status })}
          options={STATUS_OPTIONS.map(([value, label]) => ({ value, label: `${label} ${query.data ? counts[value] : ''}`.trim() }))}
        />
      </div>
      <QueryState
        query={query}
        isEmpty={() => references.isSuccess && !groups.length}
        loadingLabel="Cargando discos…"
        emptyTitle={filtering ? 'Ningún disco coincide' : 'Aún no hay referencias'}
        emptyBody={filtering ? 'Prueba con otro número, medida o estado.' : 'Las referencias se crean en Configuración o al registrar un ingreso.'}
      >
        {() => (
          <ul className="divide-y divide-line">
            {groups.map((g) => (
              // Al empezar o dejar de filtrar, cada referencia vuelve a su estado inicial.
              <Reference key={`${g.id}-${filtering}`} g={g} startOpen={filtering} />
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  )
}

function Reference({ g, startOpen }: { g: DiscGroup<DiscApi>; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen)
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-canvas">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{g.name}</span>
          {g.specs && <span className="block text-xs text-ink-3">{g.specs}</span>}
        </span>
        <span className="shrink-0 text-right text-xs text-ink-2">
          {/* Con un filtro puesto, lo que se cuenta son los que coinciden: los sin numerar no entran en la búsqueda. */}
          <span className="block">{plural(startOpen ? g.discs.length : g.discs.length + g.unnumbered, 'disco', 'discos')}</span>
          {!startOpen && g.unnumbered > 0 && (
            <span className="block text-ink-3">
              {g.discs.length} con número · {g.unnumbered} por numerar
            </span>
          )}
        </span>
        <ChevronDown className={cx('h-4 w-4 shrink-0 text-ink-3 transition', open && 'rotate-180')} />
      </button>
      {open &&
        (g.discs.length ? (
          <ul aria-label={`Discos de ${g.name}`} className="grid gap-2 px-4 pb-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
            {g.discs.map((d) => (
              <li key={d.id}>
                <a
                  href={'#/discos/' + d.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line p-3 transition hover:border-brand"
                >
                  <span className="min-w-0">
                    <span className="font-bold text-brand">{discTitle(d)}</span>
                    {d.number && d.historicalCode && <span className="block text-xs text-ink-3">antes {d.historicalCode}</span>}
                  </span>
                  <Badge tone={DISC_STATUS_API_TONE[d.status]}>{DISC_STATUS_API_LABEL[d.status]}</Badge>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-4 pt-2 text-sm text-ink-3">Aún no tiene discos numerados. El número se pone en Inventario, al entregarlo.</p>
        ))}
    </li>
  )
}
