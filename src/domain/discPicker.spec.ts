import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { normalizeNumber } from './inventory'
import { applyReference, discMatches, discsWithoutNumber, newQuickDisc, quickDiscInput, validateQuickDisc } from './discPicker'

const s = buildSeed()
const usable = s.discs.filter((d) => d.status !== 'disponible')

describe('discMatches', () => {
  it('sin texto: hasta 8 discos no disponibles, primero los en uso', () => {
    const m = discMatches(s, '')
    expect(m.length).toBe(Math.min(8, usable.length))
    expect(m.every((d) => d.status !== 'disponible')).toBe(true)
    const order = { en_uso: 0, retirado: 1, eliminado: 2, disponible: 3 }
    const ranks = m.map((d) => order[d.status])
    expect(ranks.every((r, i) => i === 0 || ranks[i - 1] <= r)).toBe(true)
  })

  it('busca por número y por referencia («x» vale como «×»)', () => {
    const d = usable.find((x) => x.number)!
    expect(discMatches(s, d.number!.toLowerCase()).map((x) => x.id)).toContain(d.id)
    const withRef = usable.find((x) => x.reference)
    if (withRef) {
      const name = s.catalogs.references.find((r) => r.id === withRef.reference)!.name
      expect(discMatches(s, name.replace('×', 'x')).length).toBeGreaterThan(0)
    }
    expect(discMatches(s, 'zzz-no-existe')).toEqual([])
  })

  it('a igual estado, primero el material sugerido', () => {
    const inUse = usable.filter((d) => d.status === 'en_uso')
    const mat = inUse[inUse.length - 1].material
    const m = discMatches(s, '', mat).filter((d) => d.status === 'en_uso')
    const firstOther = m.findIndex((d) => d.material !== mat)
    if (firstOther > 0) expect(m.slice(firstOther).every((d) => d.material !== mat)).toBe(true)
  })
})

describe('discsWithoutNumber', () => {
  it('solo discos en uso sin número asignado', () => {
    expect(discsWithoutNumber(s).every((d) => d.status === 'en_uso' && !d.number)).toBe(true)
  })
})

describe('disco rápido', () => {
  const ref = s.catalogs.references.find((r) => r.active)!
  const filled = { ...applyReference(s.catalogs, newQuickDisc(s, '999', undefined), ref.id), deliveredAt: '2026-01-10' }

  it('arranca con el número tecleado, el material sugerido y el área por defecto', () => {
    expect(newQuickDisc(s, '252', 'zr')).toMatchObject({ id: '252', material: 'zr', area: s.settings.inventory.defaultArea, status: 'en_uso' })
    expect(newQuickDisc(s)).toMatchObject({ id: '', material: '' })
  })

  it('una referencia completa sus características; quitarla las conserva', () => {
    expect(filled).toMatchObject({ reference: ref.id, material: ref.material, brand: ref.brand, color: ref.color, thickness: ref.thickness })
    expect(applyReference(s.catalogs, filled, '')).toMatchObject({ reference: '', material: ref.material })
  })

  it('valida número, campos obligatorios y fechas', () => {
    const DAY = '2026-12-18'
    expect(validateQuickDisc(s, filled, false, DAY)).toEqual({})
    expect(validateQuickDisc(s, { ...filled, id: 'no válido!' }, false, DAY).id).toMatch(/^Usa un número entero/)
    const taken = usable.find((d) => d.number)!.number!
    expect(validateQuickDisc(s, { ...filled, id: taken }, false, DAY).id).toBe('Ya existe un disco con ese número. El número de disco es único.')
    expect(validateQuickDisc(s, { ...filled, material: '', area: '' }, false, DAY)).toMatchObject({ material: 'Requerido', area: 'Requerido' })
    expect(validateQuickDisc(s, { ...filled, deliveredAt: '2027-01-01' }, false, DAY).deliveredAt).toBe('No puede ser futura.')
    const retired = { ...filled, status: 'retirado' as const, finishedAt: '2026-01-01' }
    expect(validateQuickDisc(s, retired, true, DAY).finishedAt).toBe('No puede ser anterior a la entrega.')
    expect(validateQuickDisc(s, retired, false, DAY).finishedAt).toBeUndefined()
  })

  it('el registro rápido entra en uso y manual; el completo conserva estado y fecha final', () => {
    const quick = quickDiscInput({ ...filled, notes: '', status: 'retirado', finishedAt: '2026-02-01' }, false)
    expect(quick).toMatchObject({
      id: normalizeNumber('999'),
      number: normalizeNumber('999'),
      origin: 'manual',
      status: 'en_uso',
      notes: undefined,
      finishedAt: undefined,
    })
    const full = quickDiscInput({ ...filled, status: 'retirado', finishedAt: '2026-02-01' }, true)
    expect(full).toMatchObject({ origin: 'historico', status: 'retirado', finishedAt: '2026-02-01', deliveredAt: '2026-01-10' })
    expect(quickDiscInput({ ...filled, reference: '', type: '', diameter: '', deliveredAt: '' }, true)).toMatchObject({
      reference: undefined,
      type: undefined,
      diameter: undefined,
      deliveredAt: undefined,
      finishedAt: undefined,
    })
  })
})
