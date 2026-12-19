import { describe, expect, it } from 'vitest'
import {
  discTag,
  LINE_STATUS_LABEL,
  ORDER_VERIFICATION_LABEL,
  reasonError,
  reprocessErrors,
  suggestedPieces,
  verifiableDiscs,
  verifyErrors,
  differenceText,
} from './verificationApi'

describe('verifyErrors', () => {
  it('pide disco y piezas enteras de 1 a 999', () => {
    expect(verifyErrors({ discId: '', pieces: '' })).toEqual({ discId: 'Elige el disco con que se fresó.', pieces: 'Escribe cuántas piezas válidas salieron.' })
    expect(verifyErrors({ discId: 'd1', pieces: '2' })).toEqual({})
    expect(verifyErrors({ discId: 'd1', pieces: '0' })).toEqual({ pieces: 'Las piezas van de 1 a 999.' })
    expect(verifyErrors({ discId: 'd1', pieces: '1.5' })).toEqual({ pieces: 'Las piezas van de 1 a 999.' })
    expect(verifyErrors({ discId: 'd1', pieces: '1000' })).toEqual({ pieces: 'Las piezas van de 1 a 999.' })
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

describe('reprocessErrors', () => {
  it('disco, piezas y motivo', () => {
    expect(reprocessErrors({ discId: '', pieces: '', reason: '' })).toEqual({
      discId: 'Elige el disco con que se fresó.',
      pieces: 'Escribe cuántas piezas válidas salieron.',
      reason: 'Escribe el motivo.',
    })
    expect(reprocessErrors({ discId: 'd1', pieces: '1', reason: 'Se fracturó' })).toEqual({})
  })
})
