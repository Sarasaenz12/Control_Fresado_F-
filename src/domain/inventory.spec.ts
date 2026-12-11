import { describe, expect, it } from 'vitest'
import { crearEstado, disco, registro } from '../test/estado'
import {
  availableUnits,
  daysBetween,
  discLabelById,
  discNumber,
  discUsage,
  findDisc,
  matchReferences,
  millingCheck,
  nextDiscNumbers,
  normalizeNumber,
  numberError,
  PENDING_NUMBER,
  referenceFull,
  referenceName,
  referenceShort,
  restockList,
  stockLevels,
  stockState,
} from './inventory'

describe('normalizeNumber', () => {
  it('normaliza enteros a #n y quita ceros', () => {
    expect(normalizeNumber('252')).toBe('#252')
    expect(normalizeNumber(' #0252 ')).toBe('#252')
  })
  it('conserva los códigos históricos alfanuméricos', () => {
    expect(normalizeNumber('zr-00175')).toBe('ZR-00175')
  })
})

describe('nextDiscNumbers (consecutivo global, sin reutilizar)', () => {
  it('sugiere el mayor entero usado + 1', () => {
    const s = crearEstado({ discs: [disco({ id: 'A', number: '#227' }), disco({ id: 'B', number: '#165' })] })
    expect(nextDiscNumbers(s, 1)).toEqual(['#228'])
  })

  it('ignora los códigos históricos en el contador', () => {
    const s = crearEstado({ discs: [disco({ id: 'A', number: 'PM09' }), disco({ id: 'B', number: '#10' })] })
    expect(nextDiscNumbers(s, 1)).toEqual(['#11'])
  })

  it('no reutiliza el número de un disco retirado', () => {
    const s = crearEstado({ discs: [disco({ id: 'A', number: '#5', status: 'retirado' })] })
    expect(nextDiscNumbers(s, 1)).toEqual(['#6'])
  })

  it('devuelve varios consecutivos y respeta los reservados', () => {
    const s = crearEstado({ discs: [disco({ id: 'A', number: '#1' })] })
    expect(nextDiscNumbers(s, 3, ['#3'])).toEqual(['#4', '#5', '#6'])
  })

  it('empieza en #1 sin discos', () => {
    expect(nextDiscNumbers(crearEstado(), 1)).toEqual(['#1'])
  })
})

describe('numberError', () => {
  const s = crearEstado({
    discs: [disco({ id: 'A', number: '#10', status: 'en_uso' }), disco({ id: 'B', number: '#11', status: 'retirado' })],
  })

  it('exige un número', () => expect(numberError(s, '  ')).toMatch(/obligatorio/))
  it('rechaza no enteros y ceros', () => {
    expect(numberError(s, 'abc')).toMatch(/entero positivo/)
    expect(numberError(s, '0')).toMatch(/entero positivo/)
  })
  it('rechaza más de 7 cifras', () => expect(numberError(s, '12345678')).toMatch(/7 cifras/))
  it('rechaza un número ya asignado', () => expect(numberError(s, '10')).toMatch(/ya está asignado/))
  it('rechaza el de un disco retirado: no se reutiliza', () => expect(numberError(s, '#11')).toMatch(/no se reutilizan/))
  it('acepta un número libre', () => expect(numberError(s, '12')).toBeNull())
  it('permite conservar el propio número al editar', () => expect(numberError(s, '10', 'A')).toBeNull())
})

describe('búsqueda y presentación', () => {
  const s = crearEstado({ discs: [disco({ id: 'A', number: '#252' })] })
  it('findDisc por id o por número', () => {
    expect(findDisc(s, 'A')?.id).toBe('A')
    expect(findDisc(s, '252')?.id).toBe('A')
    expect(findDisc(s, '#999')).toBeUndefined()
  })
  it('discNumber muestra el pendiente cuando no hay número', () => {
    expect(discNumber(disco())).toBe(PENDING_NUMBER)
    expect(discNumber(disco({ number: '#1' }))).toBe('#1')
  })
})

describe('existencias', () => {
  const refs = [
    { id: 'r1', name: '98×18 A2', active: true, minStock: 2 },
    { id: 'r2', name: '95×14 A1', active: true },
    { id: 'r3', name: 'Inactiva', active: false },
  ] as never[]
  const s = crearEstado({
    catalogs: { references: refs },
    discs: [
      disco({ id: 'A', reference: 'r1', receivedAt: '2026-02-01' }),
      disco({ id: 'B', reference: 'r1', receivedAt: '2026-01-01' }),
      disco({ id: 'C', reference: 'r1', status: 'en_uso' }),
    ],
  })

  it('stockState', () => {
    expect(stockState(0, 2)).toBe('agotado')
    expect(stockState(2, 2)).toBe('bajo')
    expect(stockState(3, 2)).toBe('disponible')
  })

  it('stockLevels cuenta solo los disponibles y omite referencias inactivas', () => {
    const niveles = stockLevels(s)
    expect(niveles.map((n) => n.r.id)).toEqual(['r1', 'r2'])
    expect(niveles.find((n) => n.r.id === 'r1')).toMatchObject({ qty: 2, min: 2, state: 'bajo' })
    expect(niveles.find((n) => n.r.id === 'r2')).toMatchObject({ qty: 0, state: 'agotado' })
  })

  it('restockList ordena de menos a más existencias', () => {
    expect(restockList(s).map((x) => x.r.id)).toEqual(['r2', 'r1'])
  })

  it('availableUnits va en orden FIFO por fecha de ingreso', () => {
    expect(availableUnits(s, 'r1').map((d) => d.id)).toEqual(['B', 'A'])
  })
})

describe('millingCheck', () => {
  const base = { number: '#7', deliveredAt: '2026-01-10', finishedAt: '2026-01-20' }
  const con = (d: Parameters<typeof disco>[0]) => crearEstado({ discs: [disco({ id: 'X', ...d })] })

  it('disco desconocido: sin observaciones', () => {
    expect(millingCheck(crearEstado(), 'nada')).toEqual({})
  })
  it('disponible: error, hay que registrar la entrega', () => {
    expect(millingCheck(con({ status: 'disponible' }), 'X').error).toMatch(/Registra primero su entrega/)
  })
  it('en uso: sin observaciones', () => {
    expect(millingCheck(con({ ...base, status: 'en_uso' }), 'X', '2026-01-15')).toEqual({})
  })
  it('en uso con fecha anterior a la entrega: advertencia', () => {
    expect(millingCheck(con({ ...base, status: 'en_uso' }), 'X', '2026-01-02').warning).toMatch(/anterior a la entrega/)
  })
  it('retirado sin fecha final: error', () => {
    expect(millingCheck(con({ status: 'retirado', number: '#7' }), 'X', '2026-01-15').error).toMatch(/sin fecha final/)
  })
  it('retirado sin fecha de fresado: error', () => {
    expect(millingCheck(con({ ...base, status: 'retirado' }), 'X').error).toMatch(/fecha real de fresado/)
  })
  it('retirado y fecha fuera del periodo: error', () => {
    expect(millingCheck(con({ ...base, status: 'retirado' }), 'X', '2026-02-01').error).toMatch(/fuera de ese periodo/)
  })
  it('retirado y fecha dentro del periodo: advertencia retrospectiva', () => {
    expect(millingCheck(con({ ...base, status: 'retirado' }), 'X', '2026-01-15').warning).toMatch(/retrospectivo/)
  })
})

describe('uso y fechas', () => {
  it('daysBetween', () => {
    expect(daysBetween('2026-01-01', '2026-01-04')).toBe(3)
    expect(daysBetween(undefined, '2026-01-04')).toBeNull()
  })

  it('discUsage suma fresados y reprocesos', () => {
    const s = crearEstado({
      records: [registro({ qty: 2, discId: 'D1' }), registro({ id: 'R2', qty: 1, discId: 'D1', orderId: '00002' })],
      reprocesses: [{ id: 'P', discId: 'D1', qty: 1, date: '2026-03-01' } as never],
    })
    const u = discUsage(s, 'D1')
    expect(u.units).toBe(4)
    expect(u.jobs).toBe(3)
    expect(u.orders.sort()).toEqual(['00001', '00002'])
    expect(u.last).toBe('2026-03-01')
  })
})

describe('nombres de referencia', () => {
  const catalogs = {
    diameters: [{ id: 'd98', name: '98', mm: 98 }],
    thicknesses: [
      { id: 't18', name: '18 mm', mm: 18 },
      { id: 'tx', name: '14 mm' },
    ],
    colors: [{ id: 'a2', name: 'A2' }],
    brands: [{ id: 'b1', name: 'Aidite' }],
    discTypes: [{ id: 'st', name: 'ST' }],
    references: [{ id: 'r1', name: '98×18 A2', code: 'ZR-9818', brand: 'b1', type: 'st', active: true }],
  } as never
  const s = crearEstado({ catalogs })

  it('referenceName arma «98×18 A2»', () => {
    expect(referenceName(s.catalogs, { diameter: 'd98', thickness: 't18', color: 'a2' })).toBe('98×18 A2')
  })
  it('referenceName deduce el espesor del nombre y usa ? si falta algo', () => {
    expect(referenceName(s.catalogs, { diameter: 'd98', thickness: 'tx', color: 'a2' })).toBe('98×14 A2')
    expect(referenceName(s.catalogs, { diameter: 'nada', thickness: 'nada', color: 'nada' })).toBe('?×? ?')
  })
  it('referenceFull y referenceShort', () => {
    expect(referenceFull(s, 'r1')).toBe('98×18 A2 · Aidite ST')
    expect(referenceFull(s, 'zzz')).toBe('—')
    expect(referenceShort(s, 'r1')).toBe('98×18 A2')
    expect(referenceShort(s, 'zzz')).toBe('—')
  })
  it('matchReferences por nombre, por código y filtrando marca o tipo', () => {
    expect(matchReferences(s, '98x18 a2')).toHaveLength(1)
    expect(matchReferences(s, 'zr-9818')).toHaveLength(1)
    expect(matchReferences(s, '98x18 a2', 'Aid', 'st')).toHaveLength(1)
    expect(matchReferences(s, '98x18 a2', 'Otra')).toHaveLength(0)
    expect(matchReferences(s, '98x18 a2', undefined, 'XT')).toHaveLength(0)
    expect(matchReferences(s, '77x10 b1')).toHaveLength(0)
  })
  it('discLabelById', () => {
    const t = crearEstado({ discs: [disco({ id: 'A', number: '#9' }), disco({ id: 'B' })] })
    expect(discLabelById(t, 'A')).toBe('#9')
    expect(discLabelById(t, 'B')).toBe(PENDING_NUMBER)
    expect(discLabelById(t, 'zz')).toBe('—')
    expect(discLabelById(t, null)).toBe('—')
  })
})
