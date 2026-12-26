import { describe, expect, it } from 'vitest'
import {
  discTag,
  LINE_STATUS_LABEL,
  ORDER_VERIFICATION_LABEL,
  reasonError,
  suggestedPieces,
  verifiableDiscs,
  discSpecs,
  entriesError,
  searchDiscs,
  verifyPath,
  differenceText,
} from './verificationApi'

describe('entriesError', () => {
  const e = (disc: string, qty: number, key = 1) => ({ key, disc, qty })
  it('disco en cada fila, sin repetir, con 1 a 999 piezas', () => {
    expect(entriesError([e('d1', 2), e('d2', 1, 2)])).toBeNull()
    expect(entriesError([e('', 2)])).toBe('Elige el disco de cada fila.')
    expect(entriesError([e('d1', 2), e('d1', 1, 2)])).toMatch(/disco repetido/)
    expect(entriesError([e('d1', 0)])).toBe('Cada disco lleva de 1 a 999 piezas.')
    expect(entriesError([e('d1', 1000)])).toBe('Cada disco lleva de 1 a 999 piezas.')
  })
  it('un disco ya registrado en el trabajo no se registra otra vez', () => {
    expect(entriesError([e('d1', 1)], ['d1'])).toMatch(/ya está registrado/)
  })
})

describe('suggestedPieces', () => {
  it('propone lo que falta; si no falta nada, 1', () => {
    expect(suggestedPieces({ requested: 4, valid: 1 })).toBe(3)
    expect(suggestedPieces({ requested: 2, valid: 2 })).toBe(1)
    expect(suggestedPieces({ requested: 2, valid: 5 })).toBe(1)
  })
})

describe('reasonError (verificación y reproceso)', () => {
  it('motivo obligatorio de 3 a 200 caracteres', () => {
    expect(reasonError('  ')).toBe('Escribe el motivo.')
    expect(reasonError('ab')).toBe('El motivo tiene de 3 a 200 caracteres.')
    expect(reasonError('x'.repeat(201))).toBe('El motivo tiene de 3 a 200 caracteres.')
    expect(reasonError(' Disco equivocado ')).toBeNull()
  })
})

describe('differenceText', () => {
  it('faltan, sobran o completo', () => {
    expect(differenceText(-2)).toBe('Faltan 2')
    expect(differenceText(1)).toBe('Sobra 1')
    expect(differenceText(3)).toBe('Sobran 3')
    expect(differenceText(-1)).toBe('Falta 1')
    expect(differenceText(0)).toBe('Completo')
  })
})

describe('discos', () => {
  const d = (id: string, status: string, number: string | null, historicalCode: string | null = null) => ({
    id,
    status,
    number,
    historicalCode,
    reference: '98×18 A2',
  })
  it('el nombre del disco: número, código histórico o sin número', () => {
    expect(discTag(d('a', 'IN_USE', '#228'))).toBe('#228')
    expect(discTag(d('a', 'IN_USE', null, 'ZR-00175'))).toBe('ZR-00175')
    expect(discTag(d('a', 'IN_USE', null))).toBe('Sin número')
    expect(discTag(undefined)).toBe('Disco desconocido')
  })
  it('para verificar: los entregados (en uso primero, luego retirados), en orden de número', () => {
    const list = [d('1', 'RETIRED', '#200'), d('2', 'AVAILABLE', '#300'), d('3', 'IN_USE', '#229'), d('4', 'IN_USE', '#228'), d('5', 'DELETED', '#100')]
    expect(verifiableDiscs(list).map((x) => x.id)).toEqual(['4', '3', '1'])
  })
})

describe('etiquetas', () => {
  it('estados de procedimiento y de orden en español', () => {
    expect(LINE_STATUS_LABEL).toEqual({
      PENDING: 'Pendiente',
      VERIFIED: 'Verificado',
      DISCREPANCY: 'Con discrepancia',
      PENDING_QUOTE: 'En cotización',
      REJECTED: 'Rechazado',
    })
    expect(ORDER_VERIFICATION_LABEL).toEqual({
      PENDING: 'Sin verificar',
      PARTIAL: 'Parcial',
      DISCREPANCIES: 'Con discrepancias',
      COMPLETE: 'Completa',
      NOT_REQUIRED: 'No requiere',
    })
  })
})

describe('buscar un disco', () => {
  const d = (id: string, number: string, status = 'IN_USE') => ({ id, number, status, historicalCode: null })
  const discs = [d('a', '#122'), d('b', '#22'), d('c', 'J22', 'RETIRED'), d('x', '#23', 'AVAILABLE')]
  const specs = (x: { id: string }) => (x.id === 'c' ? '98×18 A2 · PMMA' : '98×14 A1 · Zirconio')
  const ids = (q: string) => searchDiscs(discs, specs, q).map((x) => x.id)
  it('por número, con o sin #: el exacto primero; solo los entregados', () => {
    expect(ids('22')).toEqual(['b', 'a', 'c'])
    expect(ids('#122')).toEqual(['a'])
    expect(ids('23')).toEqual([])
    expect(ids('')).toEqual(['b', 'a', 'c'])
  })
  it('por la referencia, escrita con x o ×', () => {
    expect(ids('98x18')).toEqual(['c'])
    expect(ids('zirconio')).toEqual(['b', 'a'])
  })
  it('lo técnico en una línea; sin la referencia, solo la medida', () => {
    expect(discSpecs({ reference: '98×18 A2' }, { material: 'Zirconio', brand: 'Aidite', discType: 'ST' })).toBe('98×18 A2 · Zirconio · Aidite · ST')
    expect(discSpecs({ reference: '98×18 A2' })).toBe('98×18 A2')
  })
})

describe('verifyPath', () => {
  it('la orden, o uno de sus trabajos', () => {
    expect(verifyPath('o1')).toBe('/ordenes/o1/verificar')
    expect(verifyPath('o1', 'p1')).toBe('/ordenes/o1/verificar?linea=p1')
  })
})
