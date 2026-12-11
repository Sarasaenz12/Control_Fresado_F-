// Constructores de estado ficticio para pruebas de dominio. No usar datos reales.
import type { AppState, Disc, Order, OrderLine, MillingRecord } from '../models/types'

type Parcial = Partial<Omit<AppState, 'catalogs' | 'settings'>> & {
  catalogs?: Partial<AppState['catalogs']>
  settings?: unknown
}

export function crearEstado(p: Parcial = {}): AppState {
  const base = {
    version: 1,
    catalogs: {
      procedures: [
        { id: 'corona', name: 'Corona', requiresMilling: true },
        { id: 'modelo', name: 'Modelo', requiresMilling: false },
      ],
      materials: [],
      brands: [],
      colors: [],
      thicknesses: [],
      areas: [],
      reasons: [],
      discTypes: [],
      diameters: [],
      references: [],
      suppliers: [],
      locations: [],
      retireReasons: [],
      ...p.catalogs,
    },
    clients: [],
    patients: [],
    discs: [],
    invoices: [],
    movements: [],
    orders: [],
    records: [],
    reprocesses: [],
    discrepancies: [],
    audit: [],
    reviewDocs: [],
    remote: [],
    syncRuns: [],
    lastSync: '',
    charts: [],
    imports: [],
    conflicts: [],
    pendingOps: 0,
    settings: p.settings ?? { inventory: { minStock: 2 } },
  }
  return { ...base, ...p, catalogs: base.catalogs, settings: base.settings } as unknown as AppState
}

export const linea = (o: Partial<OrderLine> = {}): OrderLine => ({
  id: 'L1',
  procedure: 'corona',
  requested: 3,
  authorized: 3,
  authStatus: 'autorizado',
  ...o,
})

export const orden = (lines: OrderLine[], o: Partial<Order> = {}): Order =>
  ({ id: '00001', createdAt: '2026-01-05T10:00:00', patient: 'p', client: 'c', origin: 'sheets', payment: 'pendiente', lines, documents: [], ...o }) as Order

export const registro = (o: Partial<MillingRecord> = {}): MillingRecord =>
  ({
    id: 'R1',
    orderId: '00001',
    lineId: 'L1',
    procedure: 'corona',
    discId: 'D1',
    qty: 1,
    registeredAt: '2026-01-06T10:00:00',
    source: 'app',
    ...o,
  }) as MillingRecord

export const disco = (o: Partial<Disc> = {}): Disc =>
  ({
    id: 'D1',
    material: 'zr',
    brand: 'b',
    color: 'a2',
    thickness: '18',
    area: '',
    status: 'disponible',
    origin: 'ingreso',
    createdAt: '2026-01-01T00:00:00',
    ...o,
  }) as Disc
