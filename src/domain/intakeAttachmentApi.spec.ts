import { describe, expect, it } from 'vitest'
import { ATTACHMENT_MAX_BYTES, attachmentError, attachmentLabel } from './intakeAttachmentApi'

describe('documento de la factura de un ingreso', () => {
  it('acepta PDF, PNG o JPG hasta 5 MB', () => {
    expect(attachmentError({ name: 'f.pdf', type: 'application/pdf', size: 1000 })).toBeNull()
    expect(attachmentError({ name: 'foto.jpg', type: 'image/jpeg', size: ATTACHMENT_MAX_BYTES })).toBeNull()
    expect(attachmentError({ name: 'scan.PNG', type: '', size: 10 })).toBeNull()
  })

  it('rechaza con un mensaje claro: sin archivo, otro tipo, vacío o muy pesado', () => {
    expect(attachmentError(null)).toBe('Elige el documento de la factura (PDF o imagen).')
    expect(attachmentError({ name: 'f.xlsx', type: 'application/vnd.ms-excel', size: 10 })).toBe('Solo se aceptan PDF, PNG o JPG.')
    expect(attachmentError({ name: 'f.pdf', type: 'application/pdf', size: 0 })).toBe('El archivo está vacío.')
    expect(attachmentError({ name: 'f.pdf', type: 'application/pdf', size: 6 * 1024 * 1024 })).toBe('El archivo pesa 6 MB; el máximo es 5 MB.')
  })

  it('se muestra con su nombre y su peso', () => {
    expect(attachmentLabel({ name: 'F-1.pdf', size: 2048 })).toBe('F-1.pdf · 2 KB')
  })
})
