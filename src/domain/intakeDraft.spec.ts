import { describe, expect, it } from 'vitest'
import { emptyIntake, intakeErrors, intakeRequest, intakeUnits, type IntakeDraft } from './intakeDraft'

const DAY = '2026-12-19'
const ok: IntakeDraft = {
  supplier: '  Dental Sur ',
  invoiceNumber: ' F-120 ',
  date: '2026-12-18',
  lines: [
    { referenceId: 'r1', quantity: 3 },
    { referenceId: 'r2', quantity: 2 },
  ],
}

describe('emptyIntake', () => {
  it('arranca con la fecha del día, una línea vacía y la referencia sugerida', () => {
    expect(emptyIntake(DAY)).toEqual({ supplier: '', invoiceNumber: '', date: DAY, lines: [{ referenceId: '', quantity: 1 }] })
    expect(emptyIntake(DAY, 'r9').lines).toEqual([{ referenceId: 'r9', quantity: 1 }])
  })
})

describe('intakeErrors', () => {
  it('un ingreso completo no tiene errores', () => {
    expect(intakeErrors(ok, DAY)).toEqual({})
  })
  it('proveedor, factura y fecha obligatorios; la fecha no puede ser futura', () => {
    const e = intakeErrors({ ...ok, supplier: ' ', invoiceNumber: '', date: '' }, DAY)
    expect(e).toMatchObject({ supplier: 'Escribe el proveedor.', invoiceNumber: 'Escribe el número de factura.', date: 'Elige la fecha de compra.' })
    expect(intakeErrors({ ...ok, date: '2026-12-20' }, DAY).date).toBe('La fecha no puede ser futura.')
  })
  it('respeta los largos máximos del servidor', () => {
    expect(intakeErrors({ ...ok, supplier: 'x'.repeat(61) }, DAY).supplier).toBe('Máximo 60 caracteres.')
    expect(intakeErrors({ ...ok, invoiceNumber: 'x'.repeat(41) }, DAY).invoiceNumber).toBe('Máximo 40 caracteres.')
  })
  it('cada línea necesita referencia y una cantidad entera de 1 a 1000', () => {
    const e = intakeErrors(
      {
        ...ok,
        lines: [
          { referenceId: '', quantity: 1 },
          { referenceId: 'r2', quantity: 0 },
          { referenceId: 'r3', quantity: 1.5 },
          { referenceId: 'r4', quantity: 1001 },
        ],
      },
      DAY,
    )
    expect(e).toMatchObject({
      'lines.0.referenceId': 'Elige la referencia.',
      'lines.1.quantity': 'Entre 1 y 1000 unidades.',
      'lines.2.quantity': 'Entre 1 y 1000 unidades.',
      'lines.3.quantity': 'Entre 1 y 1000 unidades.',
    })
  })
  it('sin líneas o con una referencia repetida', () => {
    expect(intakeErrors({ ...ok, lines: [] }, DAY).lines).toBe('El ingreso necesita al menos una referencia.')
    expect(intakeErrors({ ...ok, lines: [ok.lines[0], { referenceId: 'r1', quantity: 1 }] }, DAY).lines).toBe(
      'Una referencia solo puede aparecer una vez en el ingreso.',
    )
  })
})

describe('intakeRequest', () => {
  it('lo que se envía al servidor: textos sin espacios sobrantes', () => {
    expect(intakeRequest(ok)).toEqual({ supplier: 'Dental Sur', invoiceNumber: 'F-120', date: '2026-12-18', items: ok.lines })
  })
})

describe('intakeUnits', () => {
  it('suma las unidades de todas las líneas', () => {
    expect(intakeUnits(ok.lines)).toBe(5)
    expect(intakeUnits([])).toBe(0)
  })
})
