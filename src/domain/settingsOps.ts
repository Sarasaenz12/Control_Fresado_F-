// ===== Operaciones puras de catálogos, gráficas y ajustes (estado → estado) =====
// Sin React ni servicios: el store solo las aplica. Ver docs/arquitectura.md.
import type { AppState, CatalogKey, Catalogs, ChartConfig, Settings } from '../models/types'
import { auditEvent } from './events'
import { referenceName } from './inventory'

export type CatalogEntry = Catalogs[CatalogKey][number]

/** Crea o edita una opción de catálogo (por id). En referencias recalcula el nombre. */
export function applyCatalogUpsert(st: AppState, key: CatalogKey, entry: CatalogEntry): AppState {
  const list = st.catalogs[key] as CatalogEntry[]
  const item = key === 'references' ? { ...entry, name: referenceName(st.catalogs, entry as Catalogs['references'][number]) } : entry
  const exists = list.some((x) => x.id === item.id)
  return {
    ...st,
    catalogs: { ...st.catalogs, [key]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item] },
    audit: [
      ...st.audit,
      auditEvent({
        type: 'catalogo',
        title: `Catálogo actualizado: ${item.name}`,
        detail: exists ? (item.active ? 'Editado' : 'Desactivado') : 'Nueva opción',
      }),
    ],
  }
}

export const applyChartSave = (st: AppState, c: ChartConfig): AppState => ({
  ...st,
  charts: st.charts.some((x) => x.id === c.id) ? st.charts.map((x) => (x.id === c.id ? c : x)) : [...st.charts, c],
})

export const applyChartDelete = (st: AppState, id: string): AppState => ({ ...st, charts: st.charts.filter((x) => x.id !== id) })

export const applySettings = (st: AppState, patch: Partial<Settings>): AppState => ({ ...st, settings: { ...st.settings, ...patch } })
