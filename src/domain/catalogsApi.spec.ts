import { describe, expect, it } from 'vitest'
import { CATALOGS_API, catalogNameError, emptyReferenceDraft, referenceDraftFrom, referenceCreateBody, referenceUpdateBody } from './catalogsApi'

describe('CATALOGS_API', () => {
  it('lista los catálogos que administra el servidor, cada uno con su segmento de URL', () => {
    expect(CATALOGS_API.map((c) => c.kind)).toEqual(['materials', 'brands', 'disc-types', 'colors', 'suppliers'])
  })
})

describe('catalogNameError', () => {
  it('exige un nombre de 1 a 60 caracteres, sin contar los espacios de los extremos', () => {
    expect(catalogNameError('   ')).toBe('Escribe un nombre.')
    expect(catalogNameError('x'.repeat(61))).toBe('Máximo 60 caracteres.')
    expect(catalogNameError('  Ivoclar ')).toBeNull()
  })
})

const filled = { ...emptyReferenceDraft(), materialId: 'm', brandId: 'b', discTypeId: 't', colorId: 'c', diameter: '98', height: '18' }

describe('referenceCreateBody', () => {
  it('arma el cuerpo con las medidas como números, sin mínimo ni código si están vacíos', () => {
    expect(referenceCreateBody(filled)).toEqual({
      ok: true,
      body: { materialId: 'm', brandId: 'b', discTypeId: 't', colorId: 'c', diameter: 98, height: 18, minStock: null, code: null },
    })
  })

  it('incluye el mínimo y el código cuando se escriben', () => {
    const r = referenceCreateBody({ ...filled, minStock: '3', code: ' ZR-98 ' })
    expect(r.ok && r.body).toMatchObject({ minStock: 3, code: 'ZR-98' })
  })

  it('cada característica es obligatoria', () => {
    expect(referenceCreateBody({ ...filled, colorId: '' })).toEqual({ ok: false, errors: { colorId: 'Elige una opción.' } })
  })

  it('las medidas son enteros dentro de los límites del servidor', () => {
    const r = referenceCreateBody({ ...filled, diameter: '0', height: '18.5' })
    expect(r).toEqual({ ok: false, errors: { diameter: 'Entre 1 y 300 mm.', height: 'Entre 1 y 100 mm.' } })
  })

  it('el mínimo es un entero igual o mayor que 0', () => {
    expect(referenceCreateBody({ ...filled, minStock: '-1' })).toEqual({ ok: false, errors: { minStock: 'Un número entero igual o mayor que 0.' } })
  })
})

describe('referenceUpdateBody', () => {
  it('solo edita el mínimo y el código; vacíos los quita', () => {
    expect(referenceUpdateBody({ ...filled, minStock: '', code: '' })).toEqual({ ok: true, body: { minStock: null, code: null } })
    expect(referenceUpdateBody({ ...filled, minStock: '5', code: 'A' })).toEqual({ ok: true, body: { minStock: 5, code: 'A' } })
  })

  it('valida el mínimo igual que al crear', () => {
    expect(referenceUpdateBody({ ...filled, minStock: 'x' }).ok).toBe(false)
  })
})

describe('referenceDraftFrom', () => {
  it('parte de una referencia existente para editar su mínimo y su código', () => {
    expect(referenceDraftFrom({ minStock: 4, code: null })).toMatchObject({ minStock: '4', code: '' })
    expect(referenceDraftFrom({ minStock: null, code: 'Z' })).toMatchObject({ minStock: '', code: 'Z' })
  })
})
