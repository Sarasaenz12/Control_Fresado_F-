import { useMemo, useState } from 'react'
import { Boxes, SlidersHorizontal, X, Plus, LayoutGrid, List } from 'lucide-react'
import type { DiscStatus, Filters } from '../models/types'
import { go, useApp } from '../store/store'
import { Button, Modal, PageHeader, SearchInput, Segmented, Select, cx } from '../components/ui'
import { FilterBar } from '../components/FilterBar'
import { nm } from '../components/domain'
import { DiscsResults } from '../components/discs'
import { QuickDiscForm } from '../components/DiscPicker'
import { DISC_STATUS_LABEL } from '../domain/inventory'
import { filterDiscRows } from '../domain/discs'

const STATUS_SHORT: Partial<Record<DiscStatus, string>> = { retirado: 'Retirados', eliminado: 'Eliminados' }

export function DiscsPage() {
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
            <Button
              icon={SlidersHorizontal}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              className={cx('shrink-0', activeF.length > 0 && 'border-brand text-brand')}
            >
              Filtros{activeF.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{activeF.length}</span>}
            </Button>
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
        {activeF.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2 sm:px-4">
            {activeF.map(([k, label, val]) => (
              <button
                key={k}
                onClick={() => setF({ ...f, [k]: undefined })}
                className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
                title={`Quitar filtro ${label}`}
              >
                {label}: {val}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button onClick={() => setF({})} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
              Limpiar
            </button>
          </div>
        )}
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
