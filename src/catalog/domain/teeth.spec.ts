import { describe, expect, it } from 'vitest'
import { ALL_TEETH, parseTeeth, toggleTooth, toothName } from './teeth'

describe('dientes', () => {
  it('son 32 y cada uno tiene su nombre', () => {
    expect(new Set(ALL_TEETH).size).toBe(32)
    expect(toothName(11)).toBe('Incisivo central superior derecho')
    expect(toothName(38)).toBe('Tercer molar (cordal) inferior izquierdo')
  })

  it('se eligen y se quitan, siempre en orden', () => {
    expect(toggleTooth([21], 11)).toEqual([11, 21])
    expect(toggleTooth([11, 21], 11)).toEqual([21])
  })

  it('se pueden escribir sueltos o por tramos de la misma arcada', () => {
    expect(parseTeeth('21, 11 11')).toEqual({ teeth: [11, 21], unknown: [] })
    expect(parseTeeth('12 - 22')).toEqual({ teeth: [11, 12, 21, 22], unknown: [] })
  })

  it('lo que no existe se devuelve aparte, sin adivinar', () => {
    expect(parseTeeth('11, 19, 11-41, 11-12-21, x')).toEqual({ teeth: [11], unknown: ['19', '11-41', '11-12-21', 'x'] })
  })
})
