// ===== Discos leídos del servidor: lista y ficha (puro) =====
// La lista va por referencia (Sara, 25-dic-2026): dentro de cada una, sus discos con número o código histórico. Los que
// aún no tienen número solo se cuentan: se numeran en Inventario, al entregarlos. La ficha cuenta solo lo vigente: lo revertido se ve, pero no suma.

type Status = 'AVAILABLE' | 'IN_USE' | 'RETIRED' | 'DELETED'

export const DISC_STATUS_API_LABEL: Record<Status, string> = {
  AVAILABLE: 'Disponible',
  IN_USE: 'En uso',
  RETIRED: 'Retirado',
  DELETED: 'Eliminado',
}

export const DISC_STATUS_API_TONE = { AVAILABLE: 'ok', IN_USE: 'info', RETIRED: 'mute', DELETED: 'bad' } as const

interface DiscLike {
  number: string | null
  status: Status
  historicalCode: string | null
  reference: string
}

export const discTitle = (d: Pick<DiscLike, 'number' | 'historicalCode'>) => d.number ?? d.historicalCode ?? 'Sin número'

const identified = (d: DiscLike) => d.number !== null || d.historicalCode !== null
/** Sin mayúsculas, y con las medidas escritas de una sola forma: `98x18`, `98*18` y `98×18` son lo mismo. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/(\d)\s*[x*×]\s*(?=\d)/g, '$1×')

export type DiscListStatus = 'ALL' | 'IN_USE' | 'AVAILABLE' | 'RETIRED'

const byName = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true })

export interface DiscListFilter {
  status: DiscListStatus
  q: string
}

/** Los identificados que coinciden, por número (para la búsqueda general). */
export function filterDiscList<D extends DiscLike>(discs: D[], f: DiscListFilter) {
  const q = norm(f.q)
  return discs
    .filter(identified)
    .filter((d) => f.status === 'ALL' || d.status === f.status)
    .filter((d) => !q || [d.number, d.historicalCode, d.reference].some((x) => x !== null && norm(x).includes(q)))
    .sort((a, b) => byName(discTitle(a), discTitle(b)))
}

interface ReferenceLike {
  id: string
  name: string
  material: string
  brand: string
  discType: string
}

export interface DiscGroup<D> {
  id: string
  /** Medida corta: `98×18 A2`. */
  name: string
  /** `Zirconio · Aidite · ST`; vacío si la referencia ya no está activa. */
  specs: string
  /** Los identificados que pasan el filtro, por número. */
  discs: D[]
  /** Disponibles que todavía no tienen número. */
  unnumbered: number
}

/**
 * Cada referencia con sus discos. Buscar un número deja solo ese disco; buscar algo de la referencia (medida, color,
 * marca) deja la referencia con todos los suyos. Sin filtros salen todas, también las que aún no tienen discos.
 */
export function groupDiscs<D extends DiscLike & { referenceId: string }>(discs: D[], references: ReferenceLike[], f: DiscListFilter): DiscGroup<D>[] {
  const q = norm(f.q)
  const has = (x: string | null) => x !== null && norm(x).includes(q)
  // Un disco puede ser de una referencia que se desactivó: también se muestra.
  const names = new Map([...discs.map((d) => [d.referenceId, d.reference] as const), ...references.map((r) => [r.id, r.name] as const)])
  return [...names]
    .map(([id, name]) => {
      const ref = references.find((r) => r.id === id)
      const specs = ref ? [ref.material, ref.brand, ref.discType].join(' · ') : ''
      const own = discs.filter((d) => d.referenceId === id)
      const refFound = has(`${name} ${specs}`)
      return {
        id,
        name,
        specs,
        refFound,
        unnumbered: own.filter((d) => !identified(d) && d.status === 'AVAILABLE').length,
        discs: own
          .filter(identified)
          .filter((d) => f.status === 'ALL' || d.status === f.status)
          .filter((d) => refFound || has(d.number) || has(d.historicalCode))
          .sort((a, b) => byName(discTitle(a), discTitle(b))),
      }
    })
    .filter((g) => g.discs.length > 0 || (f.status === 'ALL' && g.refFound))
    .sort((a, b) => byName(a.name, b.name) || byName(a.specs, b.specs))
    .map(({ id, name, specs, unnumbered, discs: own }) => ({ id, name, specs, unnumbered, discs: own }))
}

export function discListCounts(discs: DiscLike[]): Record<DiscListStatus, number> {
  const ids = discs.filter(identified)
  const count = (s: Status) => ids.filter((d) => d.status === s).length
  return { ALL: ids.length, IN_USE: count('IN_USE'), AVAILABLE: count('AVAILABLE'), RETIRED: count('RETIRED') }
}

interface MillingRow {
  orderId: string
  pieces: number
  revertedAt: string | null
}

/** Indicadores de la ficha: fresados y piezas válidas vigentes, órdenes distintas y piezas rehechas vigentes. */
export function discMillingStats(m: { verifications: MillingRow[]; reprocesses: MillingRow[] }) {
  const active = <R extends MillingRow>(rows: R[]) => rows.filter((r) => r.revertedAt === null)
  const v = active(m.verifications)
  const sum = (rows: MillingRow[]) => rows.reduce((t, r) => t + r.pieces, 0)
  return { jobs: v.length, pieces: sum(v), orders: new Set(v.map((r) => r.orderId)).size, remade: sum(active(m.reprocesses)) }
}

// ---------- Periodos de uso (P4: un disco reutilizable puede tener varios ciclos) ----------

/** Día local (`AAAA-MM-DD`) de un instante del servidor; un día que ya viene así se deja igual. */
function localDay(iso: string) {
  if (iso.length === 10) return iso
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const daysBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000))

export interface UsePeriod<U> {
  use: U
  /** Número del uso contado desde el primero (1 = la primera entrega). */
  cycle: number
  /** Días desde la entrega hasta la devolución, o hasta hoy si sigue en uso (como el reporte de tiempos de uso). */
  days: number
  ongoing: boolean
}

/** Los usos llegan del más reciente al más antiguo: se numeran desde el primero y se suman sus días. */
export function periodsOfUse<U extends { deliveredAt: string; endedOn: string | null }>(uses: U[], today: string) {
  const periods: UsePeriod<U>[] = uses.map((use, i) => ({
    use,
    cycle: uses.length - i,
    days: daysBetween(localDay(use.deliveredAt), use.endedOn ?? today),
    ongoing: use.endedOn === null,
  }))
  return { periods, totalDays: periods.reduce((a, p) => a + p.days, 0) }
}

/** `8 días`, `el mismo día`; si sigue en uso, `lleva 6 días` o `desde hoy`. */
export function periodDuration(days: number, ongoing: boolean) {
  if (days === 0) return ongoing ? 'desde hoy' : 'el mismo día'
  const n = `${days} ${days === 1 ? 'día' : 'días'}`
  return ongoing ? `lleva ${n}` : n
}

// ---------- Ciclo de vida ----------

interface LifeSource {
  intake: { supplier: string; date: string } | null
  historical: { deliveredOn: string | null; endedOn: string | null } | null
  /** Los más recientes primero. */
  uses: { deliveredAt: string; recipient: string; endedOn: string | null }[]
}

export interface LifeStep {
  title: string
  /** Día local; null = no aplica o no se conoce. */
  date: string | null
  text: string
  done: boolean
}

/** Ingreso → número → entrega → final. Con varios usos, la entrega y el final son los del último. */
export function lifeSteps(d: Pick<DiscLike, 'number' | 'historicalCode' | 'status'>, { intake, historical, uses }: LifeSource): LifeStep[] {
  const use = uses[0]
  const out = d.status !== 'AVAILABLE'
  const over = d.status === 'RETIRED' || d.status === 'DELETED'
  const deliveredOn = use ? localDay(use.deliveredAt) : (historical?.deliveredOn ?? null)
  const endedOn = use ? use.endedOn : (historical?.endedOn ?? null)
  const delivered = () => {
    if (use) return `A ${use.recipient}`
    return historical ? 'Antes de usar Vantia' : 'En bodega'
  }
  const finished = () => {
    if (over) return endedOn ? 'No admite más trabajos' : 'Fecha no registrada'
    if (out) return 'En uso'
    return endedOn ? 'Volvió a disponible' : 'Pendiente'
  }
  return [
    { title: 'Ingreso', date: intake?.date ?? null, text: intake?.supplier ?? 'No documentado', done: intake !== null },
    { title: 'Número', date: null, text: d.number ?? d.historicalCode ?? 'Sin asignar', done: d.number !== null || d.historicalCode !== null },
    { title: 'Entrega', date: deliveredOn, text: delivered(), done: out || !!use || !!historical },
    {
      title: over ? DISC_STATUS_API_LABEL[d.status] : 'Fin de uso',
      date: endedOn,
      text: finished(),
      done: over,
    },
  ]
}

/** Días en bodega, del ingreso a la primera entrega (o a hoy si no ha salido); null si no se conoce el ingreso. */
export function storeDays({ intake, uses }: LifeSource, today: string): number | null {
  const first = uses.at(-1)
  return intake && daysBetween(intake.date, first ? localDay(first.deliveredAt) : today)
}
