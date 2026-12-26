import { DiscListFromApi, HistoricalDiscModal } from '../components/discs-api'
import { USE_API } from '../services/dataSource'
import { useMemo, useState } from 'react'
import { Boxes, Plus, LayoutGrid, List } from 'lucide-react'
import type { DiscStatus, Filters } from '../models/types'
import { go, useApp } from '../store/store'
import { Button, Modal, PageHeader, SearchInput, Segmented, Select } from '../components/ui'
import { FilterBar } from '../components/FilterBar'
import { ActiveFilterChips, FiltersButton } from '../components/ActiveFilters'
import { nm } from '../components/domain'
import { DiscsResults } from '../components/discs'
import { QuickDiscForm } from '../components/disc-picker'
import { DISC_STATUS_LABEL } from '../domain/inventory'
import { filterDiscRows } from '../domain/discs'

const STATUS_SHORT: Partial<Record<DiscStatus, string>> = { retirado: 'Retirados', eliminado: 'Eliminados' }

/** En modo API la lista sale del servidor; en local, del almacén del prototipo. */
export function DiscsPage() {
  return USE_API ? <DiscsApiPage /> : <DiscsLocalPage />
}

function DiscsApiPage() {
  const [create, setCreate] = useState(false)
  return (
    <div className="anim-in">
      <PageHeader
        title="Discos"
        subtitle="Abre una referencia para ver sus discos, y un disco para ver su ingreso, sus entregas y lo que se fresó con él."
        actions={
          <>
            <Button icon={Boxes} onClick={() => go('/inventario')}>
              Ver inventario
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setCreate(true)}>
              Registrar disco histórico
            </Button>
          </>
        }
      />
      <DiscListFromApi />
      {create && <HistoricalDiscModal onClose={() => setCreate(false)} />}
    </div>
  )
}

function DiscsLocalPage() {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filters>({})
  const [view, setView] = useState<'tabla' | 'tarjetas'>('tabla')
  const [create, setCreate] = useState(false)
  const [st, setSt] = useState<'todos' | DiscStatus>('todos')
  const [showFilters, setShowFilters] = useState(false)
  // Los discos aún disponibles se gestionan como cantidades por referencia en Inventario (sin número todavía)
  const numbered = s.discs.filter((d) => d.status !== 'disponible')
  const rows = useMemo(() => filterDiscRows(s, { q, f, st }), [s, q, f, st])
  const count = (x: DiscStatus) => numbered.filter((d) => d.status === x).length
  const c = s.catalogs
  const FDEF: [keyof Filters, string, { id: string; name: string }[]][] = [
    ['material', 'Material', c.materials],
    ['dtype', 'Tipo', c.discTypes],
    ['brand', 'Marca', c.brands],
    ['color', 'Color', c.colors],
    ['thickness', 'Altura', c.thicknesses],
    ['area', 'Área', c.areas],
  ]
  const stOpts: { value: 'todos' | DiscStatus; label: string }[] = [
    { value: 'todos', label: `Todos ${numbered.length}` },
    ...(['en_uso', 'retirado', ...(count('eliminado') ? ['eliminado'] : [])] as DiscStatus[]).map((x) => ({
      value: x,
      label: `${STATUS_SHORT[x] ?? DISC_STATUS_LABEL[x]} ${count(x)}`,
    })),
  ]
  const activeF = FDEF.filter(([k]) => f[k]).map(([k, label, list]) => [k, label, nm(list, f[k] as string)] as const)
  return (
    <div className="anim-in">
      <PageHeader
        title="Discos"
        subtitle="Identificación, ciclo de utilización y trazabilidad de cada disco físico."
        actions={
          <>
            <Button icon={Boxes} onClick={() => go('/inventario')}>
              Ver inventario
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setCreate(true)}>
              Registrar disco histórico
            </Button>
          </>
        }
      />
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:p-4 xl:flex-row xl:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por número (#252), referencia, material…" className="flex-1" />
          <div className="flex items-end gap-2 sm:items-center">
            <label className="min-w-0 flex-1 sm:hidden">
              <span className="label">Estado del disco</span>
              <Select value={st} onChange={(v) => setSt((v || 'todos') as 'todos' | DiscStatus)} options={stOpts} />
            </label>
            <div className="hidden sm:block">
              <Segmented value={st} onChange={setSt} size="sm" options={stOpts} />
            </div>
            <FiltersButton open={showFilters} onToggle={() => setShowFilters(!showFilters)} count={activeF.length} />
            <button
              onClick={() => setView(view === 'tabla' ? 'tarjetas' : 'tabla')}
              title={view === 'tabla' ? 'Ver como tarjetas' : 'Ver como tabla'}
              aria-label={view === 'tabla' ? 'Ver como tarjetas' : 'Ver como tabla'}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-ink-2 transition hover:bg-canvas hover:text-ink sm:flex"
            >
              {view === 'tabla' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {showFilters && (
          <div className="border-b border-line bg-canvas/40 p-3 sm:p-4 anim-in">
            <FilterBar s={s} value={f} onChange={setF} keys={['material', 'dtype', 'brand', 'color', 'thickness', 'area']} />
          </div>
        )}
        <ActiveFilterChips items={activeF} onRemove={(k) => setF({ ...f, [k]: undefined })} onClear={() => setF({})} />
        <DiscsResults s={s} rows={rows} view={view} />
      </div>
      <Modal
        open={create}
        onClose={() => setCreate(false)}
        title="Registrar disco histórico"
        subtitle="Para discos con fresados pero sin ingreso documentado. No suma existencias al inventario disponible."
        size="lg"
      >
        <QuickDiscForm
          full
          onCancel={() => setCreate(false)}
          onCreated={(id) => {
            setCreate(false)
            go('/discos/' + id)
          }}
        />
      </Modal>
    </div>
  )
}
