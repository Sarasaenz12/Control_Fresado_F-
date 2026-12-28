// ===== Los dientes en numeración FDI: cuadrante y posición (puro) =====
// Derecha e izquierda son las del paciente.

const KINDS = [
  'Incisivo central',
  'Incisivo lateral',
  'Canino',
  'Primer premolar',
  'Segundo premolar',
  'Primer molar',
  'Segundo molar',
  'Tercer molar (cordal)',
]
const SIDES: Record<number, string> = { 1: 'superior derecho', 2: 'superior izquierdo', 3: 'inferior izquierdo', 4: 'inferior derecho' }

export const toothName = (tooth: number) => `${KINDS[(tooth % 10) - 1]} ${SIDES[Math.floor(tooth / 10)]}`

const outward = (quadrant: number) => KINDS.map((_, i) => quadrant * 10 + i + 1)
const inward = (quadrant: number) => outward(quadrant).reverse()

/** Como se ven de frente en un odontograma. */
export const QUADRANTS = [
  { label: 'Superior derecho', teeth: inward(1) },
  { label: 'Superior izquierdo', teeth: outward(2) },
  { label: 'Inferior derecho', teeth: inward(4) },
  { label: 'Inferior izquierdo', teeth: outward(3) },
]
const ARCHES = [
  [...inward(1), ...outward(2)],
  [...inward(4), ...outward(3)],
]
export const ALL_TEETH = ARCHES.flat()

export const sortTeeth = (teeth: Iterable<number>) => [...new Set(teeth)].sort((a, b) => a - b)

export const toggleTooth = (teeth: number[], tooth: number) => (teeth.includes(tooth) ? teeth.filter((t) => t !== tooth) : sortTeeth([...teeth, tooth]))

export const teethLabel = (teeth: number[]) => teeth.join(', ')

/** Lee «11, 21» o un tramo de la misma arcada, «13-23». Lo que no entiende lo devuelve aparte: no se adivina. */
export function parseTeeth(text: string): { teeth: number[]; unknown: string[] } {
  const teeth: number[] = []
  const unknown: string[] = []
  const parts = text
    .replace(/\s+/g, ' ')
    .replace(/ ?[-–] ?/g, '-')
    .split(/[ ,;.]+/)
    .filter(Boolean)
  for (const part of parts) {
    const numbers = part.split('-').map(Number)
    const [from, to = from] = numbers
    const arch = ARCHES.find((a) => a.includes(from!) && a.includes(to!))
    if (numbers.length > 2 || !arch) {
      unknown.push(part)
      continue
    }
    const [start, end] = [arch.indexOf(from!), arch.indexOf(to!)].sort((a, b) => a - b)
    teeth.push(...arch.slice(start, end! + 1))
  }
  return { teeth: sortTeeth(teeth), unknown }
}
