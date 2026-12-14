// ===== Datos ficticios de demostración (deterministas y relacionados entre sí) =====
import type {
  AppState,
  AuditEvent,
  Catalogs,
  Client,
  Disc,
  Discrepancy,
  MillingRecord,
  Order,
  OrderLine,
  Patient,
  RemoteEvent,
  Reprocess,
  ReviewDoc,
  AuthStatus,
  PaymentStatus,
  OrderOrigin,
  InventoryMovement,
  DiscReference,
  PurchaseInvoice,
} from '../models/types'
import { reconcileDiscrepancies } from '../domain/rules'
import { referenceName } from '../domain/inventory'

/** Persona ficticia del perfil del prototipo (el acceso real es contra la API, sin contraseñas en el código). */
export const DEMO_USER = { email: 'camila@vantia.lab', name: 'Camila Restrepo' }

const catalogs: Catalogs = {
  procedures: [
    { id: 'corona', name: 'Corona', active: true, requiresMilling: true, defaultMaterial: 'zr' },
    { id: 'carilla', name: 'Carilla', active: true, requiresMilling: true, defaultMaterial: 'zr' },
    { id: 'puente', name: 'Puente (unidad)', active: true, requiresMilling: true, defaultMaterial: 'zr' },
    { id: 'incrustacion', name: 'Incrustación', active: true, requiresMilling: true, defaultMaterial: 'cera' },
    { id: 'provisional', name: 'Provisional', active: true, requiresMilling: true, defaultMaterial: 'pmma' },
    { id: 'pilar', name: 'Pilar personalizado', active: true, requiresMilling: true, defaultMaterial: 'cocr' },
    { id: 'diseno', name: 'Diseño digital', active: true, requiresMilling: false },
  ],
  materials: [
    { id: 'zr', name: 'Zirconio', active: true },
    { id: 'pmma', name: 'PMMA', active: true },
    { id: 'cera', name: 'Cera', active: true },
    { id: 'cocr', name: 'Cromo-cobalto', active: true },
  ],
  brands: [
    { id: 'zentra', name: 'Zentra', active: true },
    { id: 'dentalis', name: 'Dentalis', active: true },
    { id: 'ortek', name: 'Ortek', active: true },
    { id: 'lumident', name: 'Lumident', active: true },
    { id: 'aidite', name: 'Aidite', active: true },
    { id: 'cercon', name: 'Cercon', active: true },
    { id: 'sirona', name: 'Sirona', active: true },
    { id: 'portux', name: 'Portux', active: true },
    { id: 'new_stetic', name: 'New Stetic', active: true },
  ],
  colors: [
    { id: 'a1', name: 'A1', active: true },
    { id: 'a2', name: 'A2', active: true },
    { id: 'a3', name: 'A3', active: true },
    { id: 'b1', name: 'B1', active: true },
    { id: 'bl2', name: 'BL2', active: true },
    { id: 'trans', name: 'Translúcido', active: true },
    { id: 'met', name: 'Metálico', active: true },
    { id: 'bl', name: 'BL', active: true },
    { id: 'white', name: 'White', active: true },
  ],
  thicknesses: ['10', '14', '16', '18', '20', '22', '25'].map((t) => ({ id: 't' + t, name: `${t} mm`, mm: +t, active: true })),
  areas: [
    { id: 'laboratorio', name: 'Laboratorio', active: true },
    { id: 'clinica', name: 'Clínica', active: true },
  ],
  reasons: [
    { id: 'fractura', name: 'Fractura', active: true },
    { id: 'error_fresado', name: 'Error de fresado', active: true },
    { id: 'ajuste', name: 'Problema de ajuste', active: true },
    { id: 'diseno', name: 'Error de diseño', active: true },
    { id: 'cambio_material', name: 'Cambio de material', active: true },
    { id: 'otros', name: 'Otros', active: true },
  ],
  discTypes: [
    { id: 'st', name: 'ST', active: true },
    { id: 'duo_ml', name: 'DUO ML', active: true },
    { id: 'ht', name: 'HT', active: true },
    { id: 'xt', name: 'XT', active: true },
    { id: '3d', name: '3D', active: true },
    { id: 'pmma', name: 'PMMA', active: true },
  ],
  diameters: [
    { id: 'd98', name: '98 mm', mm: 98, active: true },
    { id: 'd95', name: '95 mm', mm: 95, active: true },
  ],
  references: [],
  suppliers: [
    { id: 'prov_masterdent', name: 'MASTERDENT', active: true },
    { id: 'prov_andes', name: 'Dental Andes', active: true },
    { id: 'prov_zirkon', name: 'Zirkonia Import', active: true },
  ],
  locations: [
    { id: 'bodega', name: 'Bodega principal', active: true },
    { id: 'gaveta', name: 'Gaveta de la fresadora', active: true },
  ],
  retireReasons: [
    { id: 'agotado', name: 'Agotado', active: true },
    { id: 'fractura_disco', name: 'Fractura del disco', active: true },
    { id: 'contaminado', name: 'Contaminado / humedad', active: true },
    { id: 'otro_retiro', name: 'Otro', active: true },
  ],
}

// Referencias comerciales ficticias (mismo tamaño y color pueden ser de marcas o tipos distintos)
const REF_SPECS: [id: string, material: string, brand: string, type: string, diameter: string, thickness: string, color: string, code: string][] = [
  ['ref_ast18a2', 'zr', 'aidite', 'st', 'd98', 't18', 'a2', 'AID-ST-98-18-A2'], // mínimo propio: 3
  ['ref_ast18a1', 'zr', 'aidite', 'st', 'd98', 't18', 'a1', 'AID-ST-98-18-A1'],
  ['ref_aduo20a2', 'zr', 'aidite', 'duo_ml', 'd98', 't20', 'a2', 'AID-DML-98-20-A2'],
  ['ref_cht18b1', 'zr', 'cercon', 'ht', 'd98', 't18', 'b1', 'CER-HT-98-18-B1'],
  ['ref_nst16a3', 'zr', 'new_stetic', 'st', 'd98', 't16', 'a3', 'NS-ST-98-16-A3'],
  ['ref_sxt20wh', 'zr', 'sirona', 'xt', 'd98', 't20', 'white', 'SIR-XT-98-20-W'],
  ['ref_nduo18a2', 'zr', 'new_stetic', 'duo_ml', 'd98', 't18', 'a2', 'NS-DML-98-18-A2'],
  ['ref_pmma20a2', 'pmma', 'portux', 'pmma', 'd98', 't20', 'a2', 'PTX-PMMA-98-20-A2'],
  ['ref_a3d22a1', 'zr', 'aidite', '3d', 'd98', 't22', 'a1', 'AID-3D-98-22-A1'],
]
const MIN_STOCK: Record<string, number> = { ref_ast18a2: 3 }
catalogs.references = REF_SPECS.map(([id, material, brand, type, diameter, thickness, color, code]): DiscReference => {
  const r = { id, material, brand, type, diameter, thickness, color, code, active: true, name: '', minStock: MIN_STOCK[id] }
  return { ...r, name: referenceName(catalogs, r) }
})
export const SEED_CATALOGS = catalogs

const clients: Client[] = [
  { id: 'c1', name: 'Dra. Valeria Ortún', clinic: 'Clínica Sonríe Norte', area: 'clinica' },
  { id: 'c2', name: 'Dr. Martín Quesada', clinic: 'Odontología Quesada', area: 'clinica' },
  { id: 'c3', name: 'Dra. Lucía Benavides', clinic: 'Centro Dental Benavides', area: 'clinica' },
  { id: 'c4', name: 'Dr. Andrés Paredes', clinic: 'Paredes Implantes', area: 'clinica' },
  { id: 'c5', name: 'Téc. Simón Rivas', clinic: 'Laboratorio Arcadent', area: 'laboratorio' },
  { id: 'c6', name: 'Dra. Inés Calderón', clinic: 'Clínica Calderón', area: 'clinica' },
  { id: 'c7', name: 'Dr. Tomás Ferrer', clinic: 'Ferrer Estética Dental', area: 'laboratorio' },
  { id: 'c8', name: 'Téc. Elena Murcia', clinic: 'Prótesis Andina', area: 'laboratorio' },
]

const patients: Patient[] = [
  'Mariana Ezquerra',
  'Julián Portocarrero',
  'Sofía Landázuri',
  'Héctor Villamizar',
  'Daniela Arboleda',
  'Ricardo Montealegre',
  'Paula Echeverri',
  'Gustavo Lizarazo',
  'Natalia Cifuentes',
  'Felipe Garcés',
  'Lorena Uribe-Toro',
  'Esteban Saldarriaga',
  'Carolina Bermeo',
  'Óscar Valderrama',
  'Andrea Quintanilla',
].map((name, i) => ({ id: 'p' + (i + 1), name }))

// Discos históricos: su ingreso original no está documentado (se conocen por la hoja «Salida de zirconio»)
const D = (id: string, material: string, brand: string, color: string, t: string, area: string, createdAt: string, notes?: string): Disc => ({
  id,
  number: id,
  material,
  brand,
  color,
  thickness: 't' + t,
  area,
  createdAt,
  notes,
  status: 'en_uso',
  origin: 'historico',
  deliveredAt: createdAt,
  deliveredTo: 'Edgar',
})

const discs: Disc[] = [
  D('ZR-00101', 'zr', 'zentra', 'a1', '14', 'laboratorio', '2026-05-04'),
  D('ZR-00108', 'zr', 'zentra', 'a2', '16', 'laboratorio', '2026-05-12'),
  D('ZR-00112', 'zr', 'dentalis', 'a2', '18', 'laboratorio', '2026-06-01'),
  D('ZR-00117', 'zr', 'dentalis', 'a3', '14', 'clinica', '2026-06-01'),
  D('ZR-00120', 'zr', 'lumident', 'b1', '16', 'clinica', '2026-06-10'),
  D('ZR-00125', 'zr', 'zentra', 'a2', '18', 'clinica', '2026-07-02'),
  D('ZR-00132', 'zr', 'zentra', 'a2', '18', 'clinica', '2026-08-20'),
  D('ZR-00138', 'zr', 'dentalis', 'bl2', '20', 'laboratorio', '2026-08-28', 'Disco multicapa para estética anterior'),
  D('ZR-00141', 'zr', 'lumident', 'a1', '25', 'clinica', '2026-09-15'),
  D('ZR-00145', 'zr', 'zentra', 'a3', '16', 'laboratorio', '2026-10-01'),
  D('ZR-00150', 'zr', 'dentalis', 'a1', '18', 'clinica', '2026-11-02'),
  D('PM-00201', 'pmma', 'ortek', 'a2', '20', 'laboratorio', '2026-05-20'),
  D('PM-00206', 'pmma', 'ortek', 'a3', '16', 'clinica', '2026-06-05'),
  D('PM-00210', 'pmma', 'dentalis', 'b1', '20', 'laboratorio', '2026-09-01'),
  D('PM-00214', 'pmma', 'ortek', 'a1', '25', 'clinica', '2026-10-20'),
  D('CE-00301', 'cera', 'ortek', 'trans', '16', 'laboratorio', '2026-05-15'),
  D('CE-00305', 'cera', 'ortek', 'trans', '20', 'clinica', '2026-07-10'),
  D('CE-00309', 'cera', 'lumident', 'trans', '14', 'laboratorio', '2026-10-05'),
  D('CC-00401', 'cocr', 'zentra', 'met', '10', 'laboratorio', '2026-06-01'),
  D('CC-00404', 'cocr', 'dentalis', 'met', '14', 'clinica', '2026-08-15'),
]

type LineSpec = [proc: string, req: number, auth: number, auth?: AuthStatus]
type Scenario = 'complete' | 'pending' | 'partial' | 'under' | 'over' | 'quote' | 'resolved' | 'none'
interface Spec {
  n: number
  date: string
  p: number
  c: number
  origin: OrderOrigin
  pay: PaymentStatus
  lines: LineSpec[]
  sc: Scenario
  split?: number[]
  notes?: string
}

const specs: Spec[] = [
  { n: 1, date: '2026-06-03', p: 1, c: 1, origin: 'sheets', pay: 'pagada', lines: [['corona', 2, 2]], sc: 'complete' },
  {
    n: 2,
    date: '2026-06-09',
    p: 2,
    c: 5,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 3, 3],
      ['provisional', 3, 3],
    ],
    sc: 'complete',
    split: [0],
  },
  { n: 3, date: '2026-06-15', p: 3, c: 2, origin: 'pdf', pay: 'pagada', lines: [['carilla', 4, 4]], sc: 'complete' },
  {
    n: 4,
    date: '2026-06-22',
    p: 4,
    c: 3,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['pilar', 2, 2],
      ['corona', 2, 2],
    ],
    sc: 'complete',
  },
  { n: 5, date: '2026-06-30', p: 5, c: 8, origin: 'manual', pay: 'pagada', lines: [['incrustacion', 3, 3]], sc: 'complete' },
  { n: 6, date: '2026-07-06', p: 6, c: 4, origin: 'sheets', pay: 'pagada', lines: [['puente', 3, 3]], sc: 'complete' },
  { n: 7, date: '2026-07-13', p: 7, c: 6, origin: 'sheets', pay: 'pagada', lines: [['corona', 4, 4]], sc: 'complete', split: [0] },
  {
    n: 8,
    date: '2026-07-21',
    p: 8,
    c: 1,
    origin: 'sheets',
    pay: 'pagada',
    lines: [['diseno', 1, 1]],
    sc: 'none',
    notes: 'Solo diseño, sin fresado en VANTIA.',
  },
  {
    n: 9,
    date: '2026-07-28',
    p: 9,
    c: 7,
    origin: 'pdf',
    pay: 'pagada',
    lines: [
      ['corona', 1, 1],
      ['carilla', 2, 2],
    ],
    sc: 'complete',
  },
  { n: 10, date: '2026-08-04', p: 10, c: 5, origin: 'sheets', pay: 'pagada', lines: [['provisional', 6, 6]], sc: 'complete', split: [0] },
  { n: 11, date: '2026-08-11', p: 11, c: 2, origin: 'sheets', pay: 'pagada', lines: [['corona', 2, 2]], sc: 'resolved' },
  {
    n: 12,
    date: '2026-08-19',
    p: 12,
    c: 8,
    origin: 'sheets',
    pay: 'parcial',
    lines: [
      ['corona', 3, 3],
      ['puente', 3, 0, 'rechazado'],
    ],
    sc: 'complete',
  },
  {
    n: 13,
    date: '2026-08-26',
    p: 13,
    c: 3,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['incrustacion', 2, 2],
      ['corona', 1, 1],
    ],
    sc: 'complete',
  },
  { n: 14, date: '2026-09-02', p: 14, c: 4, origin: 'sheets', pay: 'pagada', lines: [['corona', 5, 5]], sc: 'complete', split: [0] },
  { n: 15, date: '2026-09-09', p: 15, c: 6, origin: 'pdf', pay: 'pagada', lines: [['pilar', 3, 3]], sc: 'complete' },
  { n: 16, date: '2026-09-16', p: 1, c: 7, origin: 'sheets', pay: 'pagada', lines: [['carilla', 6, 6]], sc: 'complete', split: [0] },
  {
    n: 17,
    date: '2026-09-23',
    p: 2,
    c: 1,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 2, 2],
      ['provisional', 2, 2],
    ],
    sc: 'complete',
  },
  { n: 18, date: '2026-09-30', p: 3, c: 5, origin: 'manual', pay: 'pagada', lines: [['corona', 3, 3]], sc: 'over' },
  {
    n: 19,
    date: '2026-10-07',
    p: 4,
    c: 8,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['diseno', 2, 2],
      ['corona', 1, 1],
    ],
    sc: 'complete',
  },
  { n: 20, date: '2026-10-14', p: 5, c: 2, origin: 'sheets', pay: 'pagada', lines: [['puente', 4, 4]], sc: 'complete', split: [0] },
  {
    n: 21,
    date: '2026-10-21',
    p: 6,
    c: 3,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 2, 2],
      ['carilla', 2, 2],
    ],
    sc: 'complete',
  },
  { n: 22, date: '2026-10-28', p: 7, c: 4, origin: 'pdf', pay: 'pagada', lines: [['incrustacion', 4, 4]], sc: 'complete' },
  {
    n: 23,
    date: '2026-11-04',
    p: 8,
    c: 7,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 3, 3],
      ['pilar', 1, 1],
    ],
    sc: 'partial',
  },
  { n: 24, date: '2026-11-10', p: 9, c: 6, origin: 'sheets', pay: 'pagada', lines: [['provisional', 4, 4]], sc: 'complete' },
  { n: 25, date: '2026-11-14', p: 10, c: 1, origin: 'sheets', pay: 'pagada', lines: [['corona', 2, 2]], sc: 'complete' },
  {
    n: 26,
    date: '2026-11-18',
    p: 11,
    c: 5,
    origin: 'sheets',
    pay: 'parcial',
    lines: [
      ['corona', 2, 2],
      ['puente', 3, 0, 'pendiente_cotizacion'],
    ],
    sc: 'quote',
  },
  {
    n: 27,
    date: '2026-11-21',
    p: 12,
    c: 8,
    origin: 'pdf',
    pay: 'pagada',
    lines: [
      ['carilla', 3, 3],
      ['corona', 2, 2],
    ],
    sc: 'partial',
  },
  {
    n: 28,
    date: '2026-11-24',
    p: 13,
    c: 2,
    origin: 'sheets',
    pay: 'parcial',
    lines: [
      ['corona', 3, 3],
      ['carilla', 2, 2],
      ['puente', 1, 0, 'pendiente_cotizacion'],
    ],
    sc: 'pending',
    notes: 'Puente pendiente de cotización con el doctor.',
  },
  {
    n: 29,
    date: '2026-11-27',
    p: 14,
    c: 3,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 1, 1],
      ['diseno', 1, 1],
    ],
    sc: 'pending',
  },
  {
    n: 30,
    date: '2026-11-30',
    p: 15,
    c: 4,
    origin: 'sheets',
    pay: 'parcial',
    lines: [
      ['corona', 2, 2],
      ['carilla', 2, 0, 'pendiente_cotizacion'],
    ],
    sc: 'pending',
  },
  { n: 31, date: '2026-12-01', p: 1, c: 6, origin: 'sheets', pay: 'pagada', lines: [['corona', 5, 5]], sc: 'under' },
  { n: 32, date: '2026-12-02', p: 2, c: 7, origin: 'manual', pay: 'pendiente', lines: [['provisional', 2, 2]], sc: 'pending' },
  {
    n: 33,
    date: '2026-12-03',
    p: 3,
    c: 1,
    origin: 'sheets',
    pay: 'pagada',
    lines: [
      ['corona', 2, 2],
      ['provisional', 1, 1],
    ],
    sc: 'pending',
  },
  {
    n: 34,
    date: '2026-12-04',
    p: 4,
    c: 5,
    origin: 'sheets',
    pay: 'pagada',
    lines: [['corona', 4, 4]],
    sc: 'pending',
    notes: '4 coronas de zirconio, sector posterior.',
  },
]

export const pad = (n: number) => String(n).padStart(5, '0')
const addDays = (d: string, n: number) => {
  const x = new Date(d + 'T10:00:00')
  x.setDate(x.getDate() + n)
  return x.toISOString().slice(0, 10)
}
const at = (d: string, h = 10, m = 0) => `${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`

function pickDisc(material: string, area: string, k: number, before: string): Disc {
  const pool = discs.filter((d) => d.material === material && d.area === area && d.createdAt <= before)
  const any = discs.filter((d) => d.material === material && d.createdAt <= before)
  const list = pool.length ? pool : any.length ? any : discs.filter((d) => d.material === material)
  return list[k % list.length]
}

function makeLine(o: number, i: number, l: LineSpec): OrderLine {
  const proc = catalogs.procedures.find((p) => p.id === l[0])!
  // Piezas dentales ficticias (notación FDI) solo cuando la cantidad es pequeña; si no, queda vacío
  const TEETH = ['11', '21', '12', '22', '13', '23', '14', '24', '15', '25', '16', '26', '36', '46', '35', '45', '31', '41']
  const start = (o * 3 + i * 5) % TEETH.length
  const teeth = l[1] <= 4 && o % 3 !== 0 ? Array.from({ length: l[1] }, (_, k) => TEETH[(start + k) % TEETH.length]).join(', ') : undefined
  return {
    id: `L${pad(o)}-${i + 1}`,
    procedure: l[0],
    requested: l[1],
    authorized: l[2],
    authStatus: l[3] ?? 'autorizado',
    material: proc.defaultMaterial,
    teeth,
  }
}

/** Órdenes cuyo fresado se registró en una unidad de inventario (en lugar de un disco histórico). */
const DISC_OVERRIDE: Record<number, string> = { 23: 'U-00005' }

export function buildSeed(): AppState {
  const orders: Order[] = []
  const records: MillingRecord[] = []
  const reprocesses: Reprocess[] = []
  const discrepancies: Discrepancy[] = []
  const audit: AuditEvent[] = []
  let r = 0,
    ev = 0
  const rid = () => `R${String(++r).padStart(4, '0')}`
  const log = (e: Omit<AuditEvent, 'id'>) => audit.push({ id: `E${String(++ev).padStart(5, '0')}`, ...e })

  for (const s of specs) {
    const id = pad(s.n)
    const client = clients[s.c - 1]
    const lines = s.lines.map((l, i) => makeLine(s.n, i, l))
    const order: Order = {
      id,
      createdAt: at(s.date, 9, 15),
      patient: 'p' + s.p,
      client: client.id,
      origin: s.origin,
      payment: s.pay,
      lines,
      documents:
        s.origin !== 'manual'
          ? [
              {
                id: 'DOC-' + id,
                name: `orden_${id}.pdf`,
                kind: 'pdf',
                source: s.origin === 'sheets' ? 'Correo de órdenes VANTIA' : 'Carga manual PDF',
                receivedAt: at(s.date, 9, 10),
              },
            ]
          : [],
      notes: s.notes,
    }
    orders.push(order)
    log({
      at: at(s.date, 9, 15),
      type: 'orden_creada',
      title: `Orden ${id} creada`,
      detail: s.origin === 'sheets' ? 'Creada por sincronización con Google Sheets' : s.origin === 'pdf' ? 'Creada desde documento PDF' : 'Registro manual',
      orderId: id,
    })
    if (s.origin === 'sheets') log({ at: at(s.date, 9, 16), type: 'pago', title: `Estado de pago: ${s.pay}`, orderId: id, after: s.pay })

    const millable = lines.filter((l) => l.authStatus === 'autorizado' && catalogs.procedures.find((p) => p.id === l.procedure)!.requiresMilling)
    const verifyDate = addDays(s.date, 2 + (s.n % 3))
    const recordLine = (line: OrderLine, qty: number, k: number, date = verifyDate, split = false) => {
      const batch = 'B' + rid()
      const disc = DISC_OVERRIDE[s.n] ? ({ id: DISC_OVERRIDE[s.n] } as Disc) : pickDisc(line.material!, client.area, s.n + k, date)
      if (split && qty > 1) {
        const second = pickDisc(line.material!, client.area, s.n + k + 1, date)
        const a = Math.ceil(qty / 2)
        records.push({
          id: rid(),
          orderId: id,
          lineId: line.id,
          procedure: line.procedure,
          discId: disc.id,
          qty: a,
          registeredAt: at(date, 11, 20),
          milledAt: addDays(date, -1),
          source: 'app',
          batch,
        })
        records.push({
          id: rid(),
          orderId: id,
          lineId: line.id,
          procedure: line.procedure,
          discId: second.id === disc.id ? pickDisc(line.material!, 'laboratorio', s.n + 3, date).id : second.id,
          qty: qty - a,
          registeredAt: at(date, 11, 21),
          milledAt: addDays(date, -1),
          source: 'app',
          batch,
        })
      } else {
        records.push({
          id: rid(),
          orderId: id,
          lineId: line.id,
          procedure: line.procedure,
          discId: disc.id,
          qty,
          registeredAt: at(date, 11, 20),
          milledAt: s.n % 4 === 0 ? undefined : addDays(date, -1),
          source: 'app',
          batch,
        })
      }
      log({
        at: at(date, 11, 22),
        type: 'verificacion',
        title: `Verificación: ${qty} × ${catalogs.procedures.find((p) => p.id === line.procedure)!.name}`,
        orderId: id,
        discId: disc.id,
        detail: split ? 'Fresado distribuido en dos discos' : `Disco ${disc.id}`,
      })
    }

    if (s.sc === 'complete') millable.forEach((l, i) => recordLine(l, l.authorized, i, verifyDate, s.split?.includes(i)))
    if (s.sc === 'partial') recordLine(millable[0], millable[0].authorized, 0)
    if (s.sc === 'quote') millable.forEach((l, i) => recordLine(l, l.authorized, i))
    if (s.sc === 'over') recordLine(millable[0], millable[0].authorized + 1, 0)
    if (s.sc === 'under') recordLine(millable[0], 3, 0, '2026-12-04')
    if (s.sc === 'resolved') {
      recordLine(millable[0], 1, 0, '2026-08-13')
      recordLine(millable[0], 1, 1, '2026-08-18')
      discrepancies.push({
        id: 'X0001',
        orderId: id,
        lineId: millable[0].id,
        type: 'faltante',
        authorized: 2,
        milled: 1,
        detectedAt: at('2026-08-13', 11, 22),
        status: 'resuelta',
        resolvedAt: at('2026-08-18', 11, 22),
        resolution: 'Resuelta automáticamente: fresado adicional registrado (1 unidad).',
        auto: true,
      })
      log({ at: at('2026-08-13', 11, 23), type: 'discrepancia', title: 'Discrepancia detectada: faltan 1 unidad', orderId: id })
      log({ at: at('2026-08-18', 11, 23), type: 'discrepancia', title: 'Discrepancia resuelta automáticamente', orderId: id })
    }
  }

  // Discrepancia manual (información del procedimiento)
  discrepancies.push({
    id: 'X0002',
    orderId: '00025',
    lineId: 'L00025-1',
    type: 'informacion',
    authorized: 2,
    milled: 2,
    detectedAt: at('2026-11-17', 15, 40),
    notes: 'La orden indica color A2, pero las coronas se fresaron en disco A1. Confirmar con la Dra. Ortún.',
    status: 'abierta',
    auto: false,
  })
  log({ at: at('2026-11-17', 15, 40), type: 'discrepancia', title: 'Discrepancia manual registrada: diferencia de información', orderId: '00025' })

  // Reprocesos ficticios vinculados al trabajo original
  const firstRec = (o: string) => records.find((x) => x.orderId === o)!
  const rp = (id: string, o: string, disc: string, qty: number, reason: string, date: string, result: Reprocess['result'], notes: string) => {
    const orig = firstRec(o)
    reprocesses.push({
      id,
      orderId: o,
      lineId: orig.lineId!,
      originalRecordId: orig.id,
      originalDiscId: orig.discId,
      discId: disc,
      qty,
      reason,
      date: at(date, 14, 5),
      result,
      notes,
      millingAuthorized: reprocesses.length % 3 !== 2,
    })
    log({
      at: at(date, 14, 5),
      type: 'reproceso',
      title: `Reproceso registrado (${qty} u.)`,
      orderId: o,
      discId: disc,
      detail: catalogs.reasons.find((x) => x.id === reason)!.name,
    })
  }
  rp('RP001', '00006', 'ZR-00125', 1, 'fractura', '2026-07-11', 'valido', 'Fractura del conector durante sinterizado.')
  rp('RP002', '00013', 'CE-00305', 1, 'ajuste', '2026-08-31', 'valido', 'Incrustación sin ajuste marginal.')
  rp('RP003', '00016', 'ZR-00141', 2, 'error_fresado', '2026-09-20', 'valido', 'Rotura de fresa a mitad de proceso.')
  rp('RP004', '00021', 'ZR-00150', 1, 'diseno', '2026-11-03', 'pendiente', 'Contacto proximal ajustado en el diseño.')
  rp('RP005', '00014', 'ZR-00141', 1, 'cambio_material', '2026-09-08', 'valido', 'Doctor solicitó mayor translucidez.')

  // Registros históricos importados previamente (Google Forms), sin orden digital
  const hist: [string, string, string, number][] = [
    ['2026-05-06', 'ZR-00101', 'corona', 3],
    ['2026-05-09', 'ZR-00101', 'carilla', 2],
    ['2026-05-14', 'ZR-00108', 'corona', 4],
    ['2026-05-16', 'PM-00201', 'provisional', 5],
    ['2026-05-21', 'CE-00301', 'incrustacion', 2],
    ['2026-05-26', 'ZR-00108', 'puente', 3],
    ['2026-05-29', 'PM-00201', 'provisional', 2],
    ['2026-05-30', 'ZR-00101', 'corona', 1],
  ]
  hist.forEach(([d, disc, proc, q], i) =>
    records.push({
      id: rid(),
      orderId: null,
      lineId: null,
      procedure: proc,
      discId: disc,
      qty: q,
      registeredAt: at(d, 12),
      milledAt: d,
      source: 'historico',
      historicSource: 'Google Forms · Hoja "Fresados 2026"',
      notes: i === 2 ? 'Orden física 0-118 (sin orden digital)' : undefined,
    }),
  )
  log({ at: at('2026-06-01', 8, 30), type: 'importacion', title: 'Importación histórica: 8 registros', detail: 'Google Sheets · Fresados 2026 (Google Forms)' })

  // Bandeja de revisión documental
  const reviewDocs: ReviewDoc[] = [
    {
      id: 'RV01',
      fileName: 'scan_orden_0412.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-05', 8, 12),
      source: 'Correo de órdenes',
      issue: 'ilegible',
      issueDetail: 'El escaneo tiene contraste muy bajo: no se pudo leer ningún campo con confianza.',
      quality: 18,
      status: 'pendiente',
      extracted: { lines: [] },
    },
    {
      id: 'RV02',
      fileName: 'foto_orden_paredes.jpg',
      kind: 'foto',
      receivedAt: at('2026-12-05', 9, 40),
      source: 'Carga manual',
      issue: 'baja_calidad',
      issueDetail: 'Fotografía desenfocada. Se leyeron algunos campos con baja confianza.',
      quality: 44,
      status: 'pendiente',
      extracted: { orderId: '0004?', client: 'c4', lines: [{ raw: 'Coronas zirc… x 2', procedure: 'corona', qty: 2 }] },
    },
    {
      id: 'RV03',
      fileName: 'orden_sin_numero.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-04', 16, 5),
      source: 'Correo de órdenes',
      issue: 'sin_numero',
      issueDetail: 'No se encontró el número de orden en el documento.',
      quality: 88,
      status: 'pendiente',
      extracted: {
        patient: 'Gustavo Lizarazo',
        client: 'c7',
        date: '2026-12-04',
        lines: [{ raw: 'Carillas zirconio 11-21', procedure: 'carilla', qty: 2, authStatus: 'autorizado' }],
      },
    },
    {
      id: 'RV04',
      fileName: 'orden_00038.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-04', 11, 30),
      source: 'Apps Script',
      issue: 'incompleta',
      issueDetail: 'Falta el nombre del paciente y el doctor solicitante.',
      quality: 91,
      status: 'pendiente',
      extracted: {
        orderId: '00038',
        date: '2026-12-04',
        payment: 'pagada',
        lines: [
          { raw: 'Corona zirconio 36', procedure: 'corona', qty: 1, authStatus: 'autorizado' },
          { raw: 'Provisional PMMA 36', procedure: 'provisional', qty: 1, authStatus: 'autorizado' },
        ],
      },
      sheetsData: { orderId: '00038', payment: 'pagada', summary: 'Pagada · 2 procedimientos' },
    },
    {
      id: 'RV05',
      fileName: 'orden_00020_reenvio.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-03', 10, 2),
      source: 'Correo de órdenes',
      issue: 'duplicada',
      issueDetail: 'La orden 00020 ya existe en el aplicativo. Posible reenvío del mismo documento.',
      quality: 95,
      status: 'pendiente',
      extracted: {
        orderId: '00020',
        patient: 'Daniela Arboleda',
        client: 'c2',
        date: '2026-10-14',
        payment: 'pagada',
        lines: [{ raw: 'Puente zirconio 4 unidades', procedure: 'puente', qty: 4, authStatus: 'autorizado' }],
      },
    },
    {
      id: 'RV06',
      fileName: 'orden_00039.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-05', 12, 18),
      source: 'Apps Script',
      issue: 'proc_desconocido',
      issueDetail: 'El procedimiento «Férula rígida fresada» no existe en el catálogo.',
      quality: 93,
      status: 'pendiente',
      extracted: {
        orderId: '00039',
        patient: 'Natalia Cifuentes',
        client: 'c6',
        date: '2026-12-05',
        payment: 'pagada',
        lines: [
          { raw: 'Férula rígida fresada', qty: 1 },
          { raw: 'Corona zirconio 46', procedure: 'corona', qty: 1, authStatus: 'autorizado' },
        ],
      },
      sheetsData: { orderId: '00039', payment: 'pagada', summary: 'Pagada · 2 procedimientos' },
    },
    {
      id: 'RV07',
      fileName: 'orden_00027_v2.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-02', 17, 45),
      source: 'Correo de órdenes',
      issue: 'diferencia_sheets',
      issueDetail: 'El PDF indica 4 carillas; Google Sheets registra 3 carillas autorizadas.',
      quality: 96,
      status: 'pendiente',
      extracted: {
        orderId: '00027',
        patient: 'Carolina Bermeo',
        client: 'c8',
        date: '2026-11-21',
        payment: 'pagada',
        lines: [
          { raw: 'Carillas zirconio x 4', procedure: 'carilla', qty: 4, authStatus: 'autorizado' },
          { raw: 'Coronas zirconio x 2', procedure: 'corona', qty: 2, authStatus: 'autorizado' },
        ],
      },
      sheetsData: { orderId: '00027', payment: 'pagada', summary: 'Pagada · 3 carillas + 2 coronas' },
    },
    {
      id: 'RV08',
      fileName: 'cotizacion_00026.pdf',
      kind: 'pdf',
      receivedAt: at('2026-12-05', 15, 3),
      source: 'Apps Script',
      issue: 'autorizacion_ambigua',
      issueDetail: 'El correo indica «aprobado parcialmente» sin especificar cuántas unidades del puente se autorizan.',
      quality: 90,
      status: 'pendiente',
      extracted: { orderId: '00026', lines: [{ raw: 'Puente zirconio 3 unidades — "aprobado parcialmente"', procedure: 'puente', qty: undefined }] },
      sheetsData: { orderId: '00026', payment: 'parcial', summary: 'Parcialmente pagada · cotización en revisión' },
    },
  ]
  reviewDocs.forEach((d) =>
    log({
      at: d.receivedAt,
      type: 'documento',
      title: `Documento enviado a revisión: ${d.fileName}`,
      detail: d.issueDetail,
      orderId: d.extracted.orderId?.match(/^\d{5}$/) ? d.extracted.orderId : undefined,
    }),
  )

  // Cola simulada de cambios pendientes en Google Sheets / Apps Script
  const newOrder = (n: number, date: string, p: number, c: number, pay: PaymentStatus, lines: LineSpec[]): Order => ({
    id: pad(n),
    createdAt: at(date, 10),
    patient: 'p' + p,
    client: 'c' + c,
    origin: 'sheets',
    payment: pay,
    lines: lines.map((l, i) => makeLine(n, i, l)),
    documents: [{ id: 'DOC-' + pad(n), name: `orden_${pad(n)}.pdf`, kind: 'pdf', source: 'Correo de órdenes VANTIA', receivedAt: at(date, 9, 58) }],
  })
  const remote: RemoteEvent[] = [
    {
      id: 'RE1',
      kind: 'nueva_orden',
      order: newOrder(35, '2026-12-06', 5, 3, 'pagada', [
        ['corona', 2, 2],
        ['incrustacion', 1, 1],
      ]),
    },
    {
      id: 'RE2',
      kind: 'nueva_orden',
      order: newOrder(36, '2026-12-06', 9, 8, 'parcial', [
        ['corona', 1, 1],
        ['carilla', 2, 0, 'pendiente_cotizacion'],
      ]),
    },
    { id: 'RE3', kind: 'pago', orderId: '00012', payment: 'pagada' },
    {
      id: 'RE4',
      kind: 'autorizacion_ambigua',
      orderId: '00030',
      text: 'Respuesta del doctor: «Sí, adelante con lo de las carillas, pero solo las de arriba».',
    },
    { id: 'RE5', kind: 'repetida', orderId: '00020' },
    { id: 'RE6', kind: 'nueva_orden', order: newOrder(37, '2026-12-07', 12, 2, 'pagada', [['provisional', 3, 3]]), failOnce: true },
  ]

  log({ at: at('2026-12-06', 18, 0), type: 'sincronizacion', title: 'Sincronización automática', detail: 'Sin cambios nuevos' })

  const inv = buildInventory(records, reprocesses, log)
  audit.sort((a, b) => a.at.localeCompare(b.at))

  let state: AppState = {
    version: SCHEMA_VERSION,
    catalogs,
    clients,
    patients,
    discs: inv.discs,
    invoices: inv.invoices,
    movements: inv.movements,
    orders,
    records,
    reprocesses,
    discrepancies,
    audit,
    reviewDocs,
    remote,
    syncRuns: [
      { id: 'S002', at: at('2026-12-06', 18, 0), newOrders: [], updated: [], documents: 0, review: 0, errors: [], manual: false },
      { id: 'S001', at: at('2026-12-05', 18, 0), newOrders: ['00034'], updated: ['00031'], documents: 3, review: 2, errors: [], manual: false },
    ],
    lastSync: at('2026-12-06', 18, 0),
    charts: [],
    settings: {
      dateFormat: 'dd/mm/aaaa',
      density: 'comoda',
      sidebarCollapsed: false,
      sync: {
        sheetsUrl: 'https://docs.google.com/spreadsheets/d/DEMO-ordenes-vantia',
        scriptUrl: 'https://script.google.com/macros/s/DEMO-apps-script/exec',
        mailbox: 'ordenes@vantia.demo',
        startDate: '2026-06-01',
        connected: { sheets: true, script: true, mail: true },
      },
      profile: { name: DEMO_USER.name, email: DEMO_USER.email, role: 'Responsable de verificación de fresados' },
      demo: { conflictOnReconnect: true },
      lastBackup: at('2026-12-07', 3, 0),
      inventory: { defaultRecipient: 'Edgar', defaultArea: 'laboratorio', minStock: 2 },
      monthlyReport: {},
    },
    imports: [
      {
        id: 'IM001',
        at: at('2026-06-01', 8, 30),
        source: 'Google Sheets',
        fileName: 'Fresados 2026 (Google Forms)',
        found: 9,
        valid: 8,
        duplicates: 1,
        incomplete: 0,
        imported: 8,
        review: 0,
      },
    ],
    conflicts: [],
    pendingOps: 0,
  }
  state = reconcileDiscrepancies(state, '2026-12-04T11:25:00')
  return state
}

export const SCHEMA_VERSION = 5
const BY = DEMO_USER.name

/** Inventario ficticio: ingresos por referencia, entregas a Edgar con número consecutivo y devoluciones. Determinista. */
export function buildInventory(records: MillingRecord[], reprocesses: Reprocess[], log?: (e: Omit<AuditEvent, 'id'>) => void) {
  const movements: InventoryMovement[] = []
  let mv = 0
  const mid = () => `M${String(++mv).padStart(4, '0')}`
  const legacy: Disc[] = discs.map((d) => ({ ...d }))

  // Ciclo de los discos históricos: fecha de entrega = primer uso conocido; algunos ya fueron retirados
  const uses = (id: string) =>
    [
      ...records.filter((r) => r.discId === id).map((r) => (r.milledAt ?? r.registeredAt).slice(0, 10)),
      ...reprocesses.filter((r) => r.discId === id).map((r) => r.date.slice(0, 10)),
    ].sort((a, b) => a.localeCompare(b))
  legacy.forEach((d) => {
    const u = uses(d.id)
    if (u[0] && u[0] < d.createdAt) d.deliveredAt = u[0]
  })
  const retireCandidates = legacy
    .map((d) => ({ d, last: uses(d.id).pop() ?? '' }))
    .filter((x) => x.last && x.last < '2026-10-15')
    .sort((a, b) => a.last.localeCompare(b.last))
    .slice(0, 4)
  retireCandidates.forEach(({ d, last }, i) => {
    d.finishedAt = addDays(last, 3)
    d.status = i === 1 ? 'eliminado' : 'retirado'
    d.retireReason = i === 1 ? 'contaminado' : 'agotado'
    d.finalNotes = i === 1 ? 'Disco expuesto a humedad; se descartó.' : 'Devuelto por Edgar al terminarlo.'
  })
  legacy.forEach((d) => {
    movements.push({
      id: mid(),
      at: at('2026-06-01', 8, 30),
      date: d.deliveredAt!,
      type: 'importacion',
      discIds: [d.id],
      qty: 1,
      by: BY,
      fromStatus: null,
      toStatus: 'en_uso',
      number: d.number,
      recipient: 'Edgar',
      area: d.area,
      notes: 'Importado de la hoja «Salida de zirconio». Ingreso original no documentado.',
    })
    if (d.finishedAt)
      movements.push({
        id: mid(),
        at: at(d.finishedAt, 16, 10),
        date: d.finishedAt,
        type: 'devolucion',
        discIds: [d.id],
        qty: 1,
        by: BY,
        fromStatus: 'en_uso',
        toStatus: d.status,
        number: d.number,
        reason: d.retireReason,
        notes: d.finalNotes,
      })
  })

  // Ingresos (identificadores internos U-00001… que no se muestran en la interfaz)
  const units: Disc[] = []
  const invoices: PurchaseInvoice[] = []
  let u = 0
  const inv = (supplier: string, date: string, lines: [string, number][], notes?: string, number?: string, location?: string, document?: string) => {
    const unitIds: string[] = []
    const invoiceId = `FC-${String(invoices.length + 1).padStart(4, '0')}`
    lines.forEach(([refId, qty]) => {
      const r = catalogs.references.find((x) => x.id === refId)!
      const ids: string[] = []
      for (let k = 0; k < qty; k++) {
        const unitId = `U-${String(++u).padStart(5, '0')}`
        ids.push(unitId)
        units.push({
          id: unitId,
          material: r.material,
          brand: r.brand,
          color: r.color,
          thickness: r.thickness,
          area: '',
          reference: r.id,
          type: r.type,
          diameter: r.diameter,
          status: 'disponible',
          origin: 'ingreso',
          supplier,
          invoiceId,
          location,
          receivedAt: date,
          createdAt: at(date, 10),
        })
      }
      unitIds.push(...ids)
      movements.push({
        id: mid(),
        at: at(date, 10, 5),
        date,
        type: 'ingreso',
        discIds: ids,
        reference: r.id,
        qty,
        by: BY,
        fromStatus: null,
        toStatus: 'disponible',
        supplier,
        invoiceId,
        notes,
      })
    })
    invoices.push({
      id: invoiceId,
      number,
      supplier: catalogs.suppliers.find((x) => x.id === supplier)?.name,
      date,
      location,
      notes,
      document,
      lines: lines.map(([reference, qty]) => ({ reference, qty })),
      unitIds,
      createdAt: at(date, 10),
      source: 'app',
    })
    log?.({
      at: at(date, 10, 5),
      type: 'inventario',
      title: `Ingreso registrado: ${unitIds.length} discos`,
      detail: [catalogs.suppliers.find((x) => x.id === supplier)?.name, number && `Factura ${number}`].filter(Boolean).join(' · '),
    })
  }
  inv(
    'prov_masterdent',
    '2026-10-05',
    [
      ['ref_ast18a2', 4],
      ['ref_cht18b1', 2],
      ['ref_nst16a3', 2],
    ],
    undefined,
    'MASTERDENT 5317',
    undefined,
    'factura_5317.pdf',
  )
  inv(
    'prov_andes',
    '2026-11-12',
    [
      ['ref_aduo20a2', 3],
      ['ref_sxt20wh', 2],
      ['ref_pmma20a2', 2],
      ['ref_nduo18a2', 2],
    ],
    undefined,
    'DA-20481',
  )
  inv(
    'prov_masterdent',
    '2026-12-01',
    [
      ['ref_ast18a1', 3],
      ['ref_ast18a2', 2],
    ],
    'Pedido urgente de A1.',
    'MASTERDENT 5402',
  )

  // Entregas a Edgar
  const deliver = (unitId: string, date: string, area: string, number: string, notes?: string) => {
    const d = units.find((x) => x.id === unitId)!
    Object.assign(d, { status: 'en_uso', deliveredAt: date, deliveredTo: 'Edgar', area, number })
    movements.push({
      id: mid(),
      at: at(date, 8, 40),
      date,
      type: 'entrega',
      discIds: [unitId],
      reference: d.reference,
      qty: 1,
      by: BY,
      fromStatus: 'disponible',
      toStatus: 'en_uso',
      recipient: 'Edgar',
      area,
      number,
      notes,
    })
    log?.({
      at: at(date, 8, 40),
      type: 'inventario',
      title: `Entrega a Edgar: ${catalogs.references.find((r) => r.id === d.reference)!.name}`,
      detail: `Disco ${number}`,
      discId: unitId,
    })
  }
  const giveBack = (unitId: string, date: string, status: 'retirado' | 'eliminado', reason: string, notes: string) => {
    const d = units.find((x) => x.id === unitId)!
    Object.assign(d, { status, finishedAt: date, retireReason: reason, finalNotes: notes })
    movements.push({
      id: mid(),
      at: at(date, 17, 5),
      date,
      type: 'devolucion',
      discIds: [unitId],
      reference: d.reference,
      qty: 1,
      by: BY,
      fromStatus: 'en_uso',
      toStatus: status,
      number: d.number,
      reason,
      notes,
    })
    log?.({ at: at(date, 17, 5), type: 'inventario', title: `Devolución y retiro: disco ${d.number ?? d.id}`, detail: notes, discId: unitId })
  }
  deliver('U-00001', '2026-10-20', 'laboratorio', '#247')
  deliver('U-00005', '2026-11-05', 'laboratorio', '#248')
  deliver('U-00012', '2026-11-20', 'clinica', '#249')
  deliver('U-00014', '2026-11-25', 'laboratorio', '#250')
  deliver('U-00002', '2026-11-28', 'clinica', '#251')
  giveBack('U-00005', '2026-12-02', 'retirado', 'agotado', 'Edgar lo devolvió terminado.')

  return { discs: [...legacy, ...units], movements, invoices }
}

/** Archivo CSV de demostración para el asistente de importación (formato Google Forms). */
export const DEMO_IMPORT_CSV = `Marca temporal,Número de orden,Paciente,Doctor,Procedimiento,Cantidad,Número de disco,Material,Fecha de fresado
01/06/2026 9:12:44,00001,Mariana Ezquerra,Dra. Valeria Ortún,Corona,2,ZR-00112,Zirconio,02/06/2026
03/06/2026 15:02:10,,Paciente sin registro,Dr. Martín Quesada,Carilla,3,ZR-00101,Zirconio,03/06/2026
04/06/2026 11:45:00,0-121,Hernán Coy,Laboratorio Arcadent,Provisional,4,PM-00201,PMMA,04/06/2026
04/06/2026 11:45:00,0-121,Hernán Coy,Laboratorio Arcadent,Provisional,4,PM-00201,PMMA,04/06/2026
07/06/2026 10:20:31,,Lina Barragán,Dra. Lucía Benavides,Incrustación,2,CE-00301,Cera,07/06/2026
10/06/2026 16:33:09,,,,Corona,,ZR-00108,Zirconio,
12/06/2026 08:51:27,0-130,Rubén Sarmiento,Dr. Andrés Paredes,Pilar personalizado,1,CC-00401,Cromo-cobalto,12/06/2026
15/06/2026 13:14:00,,Marta Gil,Téc. Elena Murcia,Puente,3,ZR-00099,Zirconio,15/06/2026
18/06/2026 17:40:12,0-138,Iván Ospina,Dr. Tomás Ferrer,Corona,1,ZR-00117,Zirconio,18/06/2026
20/06/2026 09:05:55,,Clara Nieto,Dra. Inés Calderón,Férula,1,PM-00206,PMMA,20/06/2026
22/06/2026 12:00:00,0-142,Diego Rentería,Dra. Valeria Ortún,Carilla,2,ZR-00120,Zirconio,22/06/2026
`
