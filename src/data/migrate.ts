// ===== Migraciones del almacenamiento local (IndexedDB) =====
import type { AppState, CatalogItem, Catalogs, Disc } from '../models/types'
import { SCHEMA_VERSION, SEED_CATALOGS, buildInventory } from './seed'

/**
 * Devuelve el estado migrado a la versión actual, o null si no es posible migrarlo.
 * v3 → v4: catálogos de inventario, ciclo de vida de discos y movimientos.
 * v4 → v5: inventario simplificado por referencia (sin facturas ni ubicaciones), proveedores y stock mínimo.
 * Nunca borra registros existentes, no inventa fechas y no modifica los números de disco ya registrados.
 */
export function migrateState(saved: any): AppState | null {
  if (!saved || typeof saved !== 'object') return null
  let st = saved as AppState
  if (st.version === 3) st = v3to4(st)
  if (st.version === 4) st = v4to5(st)
  if (st.version !== SCHEMA_VERSION) return null
  // Ubicaciones: se recuperan si una versión intermedia las había retirado del catálogo
  if (!st.catalogs.locations) st = { ...st, catalogs: { ...st.catalogs, locations: SEED_CATALOGS.locations } }
  // La gráfica personalizada de demostración se retira: solo se muestran las que cree el usuario
  if (st.charts.some((c) => c.id === 'CH1' && c.name === 'Coronas por disco (zirconio)'))
    st = { ...st, charts: st.charts.filter((c) => !(c.id === 'CH1' && c.name === 'Coronas por disco (zirconio)')) }
  // Reprocesos guardados antes del campo «fresado autorizado»: se completan con el mismo criterio de los datos ficticios
  if (st.reprocesses.some((r) => r.millingAuthorized === undefined))
    st = { ...st, reprocesses: st.reprocesses.map((r, i) => (r.millingAuthorized === undefined ? { ...r, millingAuthorized: i % 3 !== 2 } : r)) }
  return st
}

function v3to4(st: AppState): AppState {
  // 1. Catálogos: se conservan los existentes y se agregan las opciones nuevas que falten
  const catalogs: Catalogs = { ...SEED_CATALOGS, ...st.catalogs } as Catalogs
  const mergeList = <K extends keyof Catalogs>(k: K) => {
    const cur = ((st.catalogs as any)[k] ?? []) as any[]
    const extra = (SEED_CATALOGS[k] as any[]).filter((x) => !cur.some((c) => c.id === x.id))
    ;(catalogs as any)[k] = [...cur.map((c) => ({ ...(SEED_CATALOGS[k] as any[]).find((x) => x.id === c.id), ...c })), ...extra]
  }
  ;(['brands', 'colors', 'thicknesses', 'discTypes', 'diameters', 'references', 'retireReasons'] as (keyof Catalogs)[]).forEach(mergeList)
  catalogs.thicknesses = catalogs.thicknesses.map((t) => ({ ...t, mm: t.mm ?? (Number.parseInt(t.name, 10) || undefined) }))

  // 2. Discos existentes: mismo identificador; su número de fresado es el que ya tenían. Ingreso no documentado.
  const discs: Disc[] = st.discs.map((d: any) => ({ ...d, number: d.number ?? d.id, status: d.status ?? 'en_uso', origin: d.origin ?? 'historico' }))

  // 3. Inventario de demostración (unidades nuevas), sin tocar los discos ya registrados
  const inv = buildInventory([], [])
  const usedNumbers = new Set(discs.map((d) => d.number))
  const units = inv.discs.filter((d) => d.origin === 'ingreso' && !(d.number && usedNumbers.has(d.number)))
  const unitIds = new Set(units.map((u) => u.id))
  const movements = inv.movements.filter((m) => m.discIds.every((id) => unitIds.has(id)))

  return {
    ...st,
    version: 4,
    catalogs,
    discs: [...discs, ...units],
    invoices: [],
    movements,
    settings: { ...st.settings, inventory: { defaultRecipient: 'Edgar', defaultArea: 'laboratorio', minStock: 2 }, monthlyReport: {} },
    audit: [
      ...st.audit,
      {
        id: 'E-MIG4',
        at: new Date().toISOString().slice(0, 19),
        type: 'inventario',
        title: 'Datos actualizados a la versión 4 (inventario de discos)',
        detail: `${discs.length} discos existentes conservados como históricos · ${units.length} unidades de demostración agregadas`,
      },
    ],
  }
}

function v4to5(st: AppState): AppState {
  const rest = { ...st.catalogs, locations: st.catalogs.locations ?? SEED_CATALOGS.locations }
  // Proveedores: los del catálogo inicial más los que figuraban en los ingresos anteriores (se conservan como opciones)
  const suppliers: CatalogItem[] = [...(rest.suppliers ?? SEED_CATALOGS.suppliers)]
  const supplierOf = new Map<string, string>()
  ;(st.invoices ?? []).forEach((inv) => {
    const name = inv.supplier?.trim()
    if (!name) return
    let item = suppliers.find((x) => x.name.toLowerCase() === name.toLowerCase())
    if (!item) {
      item = { id: 'prov_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), name, active: true }
      suppliers.push(item)
    }
    supplierOf.set(inv.id, item.id)
  })
  const discs = st.discs.map((d) => (d.invoiceId && supplierOf.has(d.invoiceId) && !d.supplier ? { ...d, supplier: supplierOf.get(d.invoiceId) } : d))
  const movements = st.movements.map((m) => (m.invoiceId && supplierOf.has(m.invoiceId) && !m.supplier ? { ...m, supplier: supplierOf.get(m.invoiceId) } : m))
  const charts = st.charts.map((c) => {
    const f: any = { ...c.filters }
    delete f.location
    delete f.invoice
    const bad = (d?: string) => d === 'ubicacion' || d === 'factura'
    return { ...c, filters: f, dimension: bad(c.dimension) ? 'referencia' : c.dimension, series: bad(c.series) ? undefined : c.series } as typeof c
  })
  return {
    ...st,
    version: SCHEMA_VERSION,
    catalogs: { ...rest, suppliers } as Catalogs,
    discs,
    movements,
    charts,
    invoices: st.invoices ?? [],
    settings: { ...st.settings, inventory: { ...st.settings.inventory, minStock: st.settings.inventory?.minStock ?? 2 } },
    audit: [
      ...st.audit,
      {
        id: 'E-MIG5',
        at: new Date().toISOString().slice(0, 19),
        type: 'inventario',
        title: 'Inventario simplificado por referencia (versión 5)',
        detail: `Se conservan facturas, ubicaciones y registros anteriores. ${suppliers.length} proveedores disponibles. Stock mínimo general: ${st.settings.inventory?.minStock ?? 2}.`,
      },
    ],
  }
}
