import { useState } from 'react'
import type { Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Select, cx } from '../ui'
import { FilterBar, PRESETS } from '../FilterBar'
import { nm } from '../domain'
import { ActiveFilterChips, FiltersButton } from '../ActiveFilters'

export type AuthFilter = '' | 'si' | 'no'

/** Periodo, filtros (área, procedimiento, material y fresado autorizado) y chips de los activos. */
export function ReprocessFilters({ f, setF, auth, setAuth }: { f: Filters; setF: (f: Filters) => void; auth: AuthFilter; setAuth: (a: AuthFilter) => void }) {
  const { s } = useApp()
  const [showFilters, setShowFilters] = useState(false)
  const c = s.catalogs
  const FDEF: [keyof Filters, string, { id: string; name: string }[]][] = [
    ['area', 'Área', c.areas],
    ['procedure', 'Procedimiento', c.procedures],
    ['material', 'Material', c.materials],
  ]
  const activeF: (readonly [string, string, string, () => void])[] = [
    ...FDEF.filter(([k]) => f[k]).map(([k, label, list]) => [k as string, label, nm(list, f[k] as string), () => setF({ ...f, [k]: undefined })] as const),
    ...(auth ? [['auth', 'Fresado autorizado', auth === 'si' ? 'Sí' : 'No', () => setAuth('')] as const] : []),
  ]
  const periodId = PRESETS.find((x) => (x.from() || undefined) === f.from && !f.to)?.id ?? 'todo'
  return (
    <div className="card mb-4">
      <div className="flex items-end gap-2 p-3 sm:items-center sm:p-4">
        <label className="min-w-0 flex-1 sm:w-56 sm:flex-none">
          <span className="label sm:hidden">Periodo</span>
          <Select
            aria-label="Periodo"
            value={periodId}
            onChange={(v) => setF({ ...f, from: PRESETS.find((x) => x.id === v)?.from() || undefined, to: undefined })}
            options={PRESETS.map((x) => ({ value: x.id, label: x.label }))}
          />
        </label>
        <div className="hidden flex-1 sm:block" />
        <FiltersButton open={showFilters} onToggle={() => setShowFilters(!showFilters)} count={activeF.length} />
      </div>
      {showFilters && (
        <div className="flex flex-wrap items-end gap-2 border-t border-line bg-canvas/40 p-3 sm:p-4 anim-in">
          <FilterBar
            s={s}
            value={{ ...f, from: undefined, to: undefined }}
            onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
            keys={['area', 'procedure', 'material']}
            className="contents"
          />
          <label className="min-w-[calc(50%-4px)] flex-1 sm:min-w-0 sm:flex-none">
            <span className="label">Fresado autorizado</span>
            <Select
              value={auth}
              onChange={(v) => setAuth(v as AuthFilter)}
              placeholder="Todos"
              options={[
                { value: 'si', label: 'Sí' },
                { value: 'no', label: 'No' },
              ]}
              className={cx('sm:w-40', auth && 'border-brand/50 bg-brand-50/40 font-semibold text-brand')}
            />
          </label>
        </div>
      )}
      <ActiveFilterChips
        items={activeF.map(([k, label, val]) => [k, label, val] as const)}
        onRemove={(k) => activeF.find(([key]) => key === k)?.[3]()}
        onClear={() => {
          setF({ from: f.from, to: f.to })
          setAuth('')
        }}
        className="border-t border-line px-3 py-2 sm:px-4"
      />
    </div>
  )
}
