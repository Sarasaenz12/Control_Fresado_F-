import { describe, expect, it } from 'vitest'
import { quoteAnswerBody, quoteValueBody } from './quoteApi'

const REASON = 'Escribe de 3 a 200 caracteres.'

describe('quoteValueBody', () => {
  it('lee el valor en pesos; antes de la respuesta no pide motivo', () => {
    expect(quoteValueBody('900.000', '', 'NEEDS_VALUE')).toEqual({ ok: true, body: { unitPrice: 900000 } })
    expect(quoteValueBody('900.000', '', 'AWAITING_ANSWER')).toEqual({ ok: true, body: { unitPrice: 900000 } })
  })
  it('si ya se había aceptado, pide el motivo', () => {
    expect(quoteValueBody('1.100.000', ' ', 'ACCEPTED')).toEqual({ ok: false, errors: { unitPrice: undefined, reason: REASON } })
    expect(quoteValueBody('1.100.000', ' Una pieza más ', 'ACCEPTED')).toEqual({ ok: true, body: { unitPrice: 1100000, reason: 'Una pieza más' } })
  })
  it('un valor ilegible no se adivina', () => {
    expect(quoteValueBody('9,5', '', 'NEEDS_VALUE')).toEqual({
      ok: false,
      errors: { unitPrice: 'Escribe el valor en pesos, sin centavos.', reason: undefined },
    })
  })
})

describe('quoteAnswerBody', () => {
  it('solo pide motivo al aprobar sin preguntarle al cliente', () => {
    expect(quoteAnswerBody('ACCEPTED', '')).toEqual({ ok: true, body: { answer: 'ACCEPTED' } })
    expect(quoteAnswerBody('REJECTED', '')).toEqual({ ok: true, body: { answer: 'REJECTED' } })
    expect(quoteAnswerBody('APPROVED', '')).toEqual({ ok: false, error: REASON })
    expect(quoteAnswerBody('APPROVED', ' Ya lo habló ')).toEqual({ ok: true, body: { answer: 'APPROVED', reason: 'Ya lo habló' } })
  })
})
