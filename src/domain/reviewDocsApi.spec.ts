import { describe, expect, it } from 'vitest'
import { assignNumberError, DOCUMENT_KIND_LABEL, fileSize, MAX_PDF_BYTES, readingLines, REVIEW_REASON_LABEL, uploadError } from './reviewDocsApi'

describe('assignNumberError', () => {
  const INVALID = 'Escribe el número como 00026 o con su letra, D001 o T001.'

  it('acepta los antiguos de 1 a 5 dígitos', () => {
    expect(assignNumberError('')).toBe('Escribe el número de la orden.')
    expect(assignNumberError(' 26 ')).toBeNull()
    expect(assignNumberError('00026')).toBeNull()
    expect(assignNumberError('123456')).toBe(INVALID)
    expect(assignNumberError('26a')).toBe(INVALID)
    expect(assignNumberError('0')).toBe(INVALID)
  })

  it('acepta los de letra del tipo de cliente, como se escriban (el servidor los normaliza)', () => {
    for (const n of ['D001', 'd1', 'D-001', 'T 45', 'N° D1']) expect(assignNumberError(n)).toBeNull()
    for (const n of ['X001', 'D', 'D000', 'DD1']) expect(assignNumberError(n)).toBe(INVALID)
  })
})

describe('uploadError', () => {
  it('solo PDF de hasta 50 MB', () => {
    expect(uploadError(null)).toBe('Elige un PDF.')
    expect(uploadError({ name: 'orden 00026.pdf', type: 'application/pdf', size: 10 })).toBeNull()
    expect(uploadError({ name: 'ORDEN.PDF', type: '', size: 10 })).toBeNull()
    expect(uploadError({ name: 'foto.jpg', type: 'image/jpeg', size: 10 })).toBe('Solo se aceptan archivos PDF.')
    expect(uploadError({ name: 'a.pdf', type: 'application/pdf', size: MAX_PDF_BYTES + 1 })).toBe('El PDF pesa más de 50 MB.')
  })
})

describe('fileSize', () => {
  it('en KB o MB', () => {
    expect(fileSize(512)).toBe('1 KB')
    expect(fileSize(150 * 1024)).toBe('150 KB')
    expect(fileSize(3.5 * 1024 * 1024)).toBe('3.5 MB')
  })
})

describe('readingLines', () => {
  it('lo leído en una línea por trabajo; sin lectura, nada', () => {
    expect(readingLines(null)).toEqual([])
    expect(
      readingLines({
        documentType: 'PRICE_TICKET',
        number: '00026',
        items: [
          { name: 'Corona', detail: 'Zirconio', quantity: 2, toQuote: false },
          { name: 'Carilla', detail: null, quantity: 1, toQuote: true },
        ],
      }),
    ).toEqual(['2 × Corona — Zirconio', '1 × Carilla · a cotizar'])
  })
})

describe('etiquetas', () => {
  it('cada motivo y clase en español', () => {
    expect(Object.keys(REVIEW_REASON_LABEL)).toHaveLength(8)
    expect(REVIEW_REASON_LABEL.ORDER_NOT_FOUND).toBe('La orden aún no existe')
    expect(DOCUMENT_KIND_LABEL).toEqual({ WORK_ORDER: 'Orden de trabajo', PRICE_TICKET: 'Ticket de precios' })
  })
})
