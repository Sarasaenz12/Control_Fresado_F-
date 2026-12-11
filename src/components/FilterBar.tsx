import React from 'react'
import { CalendarRange, RotateCcw } from 'lucide-react'
import type { AppState, Filters } from '../models/types'
import { Select, cx } from './ui'
import { today } from '../domain/labels'

const shift = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}
export const PRESETS = [
  { id: '30', label: 'Últimos 30 días', from: () => shift(30) },
  { id: '90', label: 'Últimos 90 días', from: () => shift(90) },
  { id: 'anio', label: 'Este año', from: () => today().slice(0, 4) + '-01-01' },
  { id: 'todo', label: 'Todo el historial', from: () => '' },
]

export type FilterKey = 'fecha' | 'area' | 'procedure' | 'material' | 'brand' | 'color' | 'thickness' | 'client' | 'disc' | 'status' | 'reference' | 'dtype'

/** Barra de filtros reutilizable (dashboard, reportes, constructor). */
export function FilterBar({
  s,
  value,
  onChange,
  keys = ['fecha', 'area', 'procedure', 'material'],
  className,
}: {
  s: AppState
  value: Filters
  onChange: (f: Filters) => void
  keys?: FilterKey[]
  className?: string
}) {
  const c = s.catalogs
  const opt = (l: { id: string; name: string; active?: boolean }[]) => l.map((x) => ({ value: x.id, label: x.name }))
  const preset = PRESETS.find((p) => (p.from() || undefined) === value.from && !value.to)?.id ?? (value.from || value.to ? 'custom' : 'todo')
  const active = Object.values(value).filter(Boolean).length
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch })
  return (
    <div className={cx('flex flex-wrap items-end gap-2', className)}>
      {keys.includes('fecha') && (
        <>
          <div className="w-full sm:w-auto">
            <span className="label flex items-center gap-1">
              <CalendarRange className="h-3.5 w-3.5" />
              Periodo
            </span>
            <Select
              value={preset}
              onChange={(v) => {
                const p = PRESETS.find((x) => x.id === v)
                if (p) set({ from: p.from() || undefined, to: undefined })
                else set({ from: value.from ?? shift(60), to: today() })
              }}
              options={[...PRESETS.map((p) => ({ value: p.id, label: p.label })), { value: 'custom', label: 'Personalizado…' }]}
              className="sm:w-44"
            />
          </div>
          {preset === 'custom' && (
            <div className="flex w-full gap-2 sm:w-auto">
              <label className="flex-1">
                <span className="label">Desde</span>
                <input type="date" className="input" value={value.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} />
              </label>
              <label className="flex-1">
                <span className="label">Hasta</span>
                <input type="date" className="input" value={value.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} />
              </label>
            </div>
          )}
        </>
      )}
      {keys.includes('area') && <FilterSelect label="Área" value={value.area} onChange={(v) => set({ area: v })} options={opt(c.areas)} />}
      {keys.includes('procedure') && (
        <FilterSelect label="Procedimiento" value={value.procedure} onChange={(v) => set({ procedure: v })} options={opt(c.procedures)} />
      )}
      {keys.includes('material') && <FilterSelect label="Material" value={value.material} onChange={(v) => set({ material: v })} options={opt(c.materials)} />}
      {keys.includes('brand') && <FilterSelect label="Marca" value={value.brand} onChange={(v) => set({ brand: v })} options={opt(c.brands)} />}
      {keys.includes('color') && <FilterSelect label="Color" value={value.color} onChange={(v) => set({ color: v })} options={opt(c.colors)} />}
      {keys.includes('thickness') && (
        <FilterSelect label="Altura" value={value.thickness} onChange={(v) => set({ thickness: v })} options={opt(c.thicknesses)} />
      )}
      {keys.includes('client') && (
        <FilterSelect
          label="Cliente"
          value={value.client}
          onChange={(v) => set({ client: v })}
          options={s.clients.map((x) => ({ value: x.id, label: x.name }))}
        />
      )}
      {keys.includes('disc') && (
        <FilterSelect
          label="Disco"
          value={value.disc}
          onChange={(v) => set({ disc: v })}
          options={s.discs.filter((x) => x.status !== 'disponible').map((x) => ({ value: x.id, label: x.number ?? 'Sin número' }))}
        />
      )}
      {keys.includes('dtype') && <FilterSelect label="Tipo" value={value.dtype} onChange={(v) => set({ dtype: v })} options={opt(c.discTypes)} />}
      {keys.includes('reference') && (
        <FilterSelect
          label="Referencia"
          value={value.reference}
          onChange={(v) => set({ reference: v })}
          options={c.references.map((x) => ({
            value: x.id,
            label: `${x.name} · ${c.brands.find((b) => b.id === x.brand)?.name ?? ''} ${c.discTypes.find((t) => t.id === x.type)?.name ?? ''}`,
          }))}
        />
      )}
      {keys.includes('status') && (
        <FilterSelect
          label="Estado"
          value={value.status}
          onChange={(v) => set({ status: v as Filters['status'] })}
          options={[
            { value: 'pendiente', label: 'Pendiente de verificar' },
            { value: 'parcial', label: 'Parcialmente completa' },
            { value: 'discrepancias', label: 'Con discrepancias' },
            { value: 'completa', label: 'Completa' },
            { value: 'no_requiere', label: 'No requiere fresado' },
          ]}
        />
      )}
      {active > 0 && (
        <button onClick={() => onChange({})} className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-brand hover:bg-brand-50">
          <RotateCcw className="h-3.5 w-3.5" />
          Restablecer
        </button>
      )}
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value?: string
  onChange: (v?: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="min-w-[calc(50%-4px)] flex-1 sm:min-w-0 sm:flex-none">
      <span className="label">{label}</span>
      <Select
        value={value ?? ''}
        onChange={(v) => onChange(v || undefined)}
        options={options}
        placeholder="Todos"
        className={cx('sm:w-40', value && 'border-brand/50 bg-brand-50/40 font-semibold text-brand')}
      />
    </label>
  )
}

const CHIP_LABEL: Partial<Record<FilterKey, string>> = {
  area: 'Área',
  procedure: 'Procedimiento',
  material: 'Material',
  brand: 'Marca',
  color: 'Color',
  thickness: 'Altura',
  client: 'Cliente',
  disc: 'Disco',
  dtype: 'Tipo',
  reference: 'Referencia',
  status: 'Estado',
}
const STATUS_NAME: Record<string, string> = {
  pendiente: 'Pendiente de verificar',
  parcial: 'Parcialmente completa',
  discrepancias: 'Con discrepancias',
  completa: 'Completa',
  no_requiere: 'No requiere',
}
/** Filtros activos (sin el periodo) como etiquetas legibles: [clave, etiqueta, valor]. */
export function activeFilterChips(s: AppState, f: Filters, keys: FilterKey[]): [keyof Filters, string, string][] {
  const c = s.catalogs
  const name = (l: { id: string; name: string }[], id: string) => l.find((x) => x.id === id)?.name ?? id
  const val = (k: FilterKey, id: string): string => {
    switch (k) {
      case 'area':
        return name(c.areas, id)
      case 'procedure':
        return name(c.procedures, id)
      case 'material':
        return name(c.materials, id)
      case 'brand':
        return name(c.brands, id)
      case 'color':
        return name(c.colors, id)
      case 'thickness':
        return name(c.thicknesses, id)
      case 'dtype':
        return name(c.discTypes, id)
      case 'client':
        return s.clients.find((x) => x.id === id)?.name ?? id
      case 'disc':
        return s.discs.find((x) => x.id === id)?.number ?? 'Sin número'
      case 'reference': {
        const r = c.references.find((x) => x.id === id)
        return r ? r.name : id
      }
      case 'status':
        return STATUS_NAME[id] ?? id
      default:
        return id
    }
  }
  return keys.filter((k) => k !== 'fecha' && (f as any)[k]).map((k) => [k as keyof Filters, CHIP_LABEL[k] ?? k, val(k, (f as any)[k])])
}

/** Periodo rápido + rango de fechas «Desde / Hasta». Al elegir un periodo se llenan las fechas; al cambiar una fecha queda «Personalizado». */
export function PeriodRange({ value, onChange }: { value: Filters; onChange: (f: Filters) => void }) {
  const id = PRESETS.find((p) => (p.from() || undefined) === value.from && !value.to)?.id ?? (value.from || value.to ? 'custom' : 'todo')
  return (
    <>
      <label className="col-span-2 min-w-0 sm:w-44">
        <span className="label">Periodo</span>
        <Select
          value={id}
          onChange={(v) => {
            const p = PRESETS.find((x) => x.id === v)
            if (p) onChange({ ...value, from: p.from() || undefined, to: undefined })
          }}
          options={[...PRESETS.map((p) => ({ value: p.id, label: p.label })), ...(id === 'custom' ? [{ value: 'custom', label: 'Personalizado' }] : [])]}
        />
      </label>
      <label className="min-w-0 sm:w-40">
        <span className="label">Desde</span>
        <input
          type="date"
          className="input"
          value={value.from ?? ''}
          max={value.to ?? today()}
          onChange={(e) => onChange({ ...value, from: e.target.value || undefined })}
        />
      </label>
      <label className="min-w-0 sm:w-40">
        <span className="label">Hasta</span>
        <input
          type="date"
          className="input"
          value={value.to ?? today()}
          min={value.from}
          max={today()}
          onChange={(e) => onChange({ ...value, to: e.target.value && e.target.value !== today() ? e.target.value : undefined })}
        />
      </label>
    </>
  )
}
