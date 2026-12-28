import { describe, expect, it } from 'vitest'
import {
  consentError,
  emptyRequestDraft,
  fileDetail,
  fileReasonError,
  isEmptyRequest,
  needsConsent,
  orderFileError,
  orderFilesError,
  requestBody,
  toRequestDraft,
  type OrderFileApi,
} from './requestApi'

const draft = (over = {}) => ({ ...emptyRequestDraft(), ...over })

describe('autorización del paciente', () => {
  it('se pide solo si se escribe un paciente nuevo o distinto', () => {
    const saved = draft({ patientName: 'Paciente Demo' })
    expect(needsConsent(draft())).toBe(false)
    expect(needsConsent(draft({ patientIdentification: '000' }))).toBe(true)
    expect(needsConsent(draft({ patientName: ' Paciente Demo ' }), saved)).toBe(false)
    expect(needsConsent(draft({ patientName: 'Otro' }), saved)).toBe(true)
    expect(needsConsent(draft(), saved)).toBe(false)
  })
  it('sin la casilla avisa', () => {
    expect(consentError(draft({ patientName: 'Demo' }))).toMatch(/casilla/)
    expect(consentError(draft({ patientName: 'Demo', consent: true }))).toBeNull()
  })
})

describe('lo que se envía', () => {
  it('lo vacío va nulo y sin paciente no hay paciente', () => {
    const empty = draft({ observations: '  ' })
    expect(requestBody(empty)).toEqual({ observations: null, paymentMethod: null, patient: null, consent: false })
    expect(isEmptyRequest(empty)).toBe(true)
    expect(isEmptyRequest(draft({ paymentMethod: 'CASH' }))).toBe(false)
  })
  it('lo guardado vuelve igual al formulario', () => {
    const r = { observations: 'Nota', paymentMethod: 'TRANSFER' as const, patient: { name: 'Demo', identification: null }, consent: null }
    expect(requestBody(toRequestDraft(r))).toEqual({ observations: 'Nota', paymentMethod: 'TRANSFER', patient: r.patient, consent: false })
    expect(toRequestDraft({ observations: null, paymentMethod: null, patient: null, consent: null })).toEqual(emptyRequestDraft())
  })
})

describe('archivos', () => {
  it('avisa antes de enviar uno que no sirve', () => {
    expect(orderFileError({ name: 'a.STL', size: 10 })).toBeNull()
    expect(orderFileError({ name: 'a.exe', size: 10 })).toMatch(/no se puede subir/)
    expect(orderFileError({ name: 'a.stl', size: 0 })).toMatch(/vacío/)
    expect(orderFileError({ name: 'a.stl', size: 101 * 1024 * 1024 })).toMatch(/máximo es 100 MB/)
    expect(
      orderFilesError([
        { name: 'a.stl', size: 1 },
        { name: 'b.exe', size: 1 },
      ]),
    ).toMatch(/b\.exe/)
    expect(orderFilesError([])).toBeNull()
  })
  it('dice dónde está cada uno', () => {
    const f: OrderFileApi = { id: 'f', position: 1, name: 'a.stl', size: 2048, url: null, uploadedBy: null, uploadedAt: '' }
    expect(fileDetail(f)).toBe('a.stl · 2 KB')
    expect(fileDetail({ ...f, name: null, url: 'https://drive.google.com/x' })).toMatch(/Drive/)
  })
  it('quitar uno pide motivo', () => {
    expect(fileReasonError(' x ')).toMatch(/motivo/)
    expect(fileReasonError('Era de otro caso')).toBeNull()
  })
})
