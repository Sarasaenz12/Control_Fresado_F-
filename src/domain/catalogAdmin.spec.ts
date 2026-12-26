import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { catalogUsage, newCatalogItem, parseMinStock, settingsTab, validateCatalogName, validatePasswordChange, validateReference } from './catalogAdmin'

const s = buildSeed()

describe('settingsTab', () => {
  it('acepta las pestañas conocidas y cae en catálogos', () => {
    expect(settingsTab('general')).toBe('general')
    expect(settingsTab('importaciones')).toBe('importaciones')
    expect(settingsTab('otra')).toBe('catalogos')
    expect(settingsTab(undefined)).toBe('catalogos')
  })

  it('usuarios solo existe con el servidor (en el prototipo no hay usuarios que administrar)', () => {
    expect(settingsTab('usuarios')).toBe('catalogos')
    expect(settingsTab('usuarios', true)).toBe('usuarios')
    expect(settingsTab('papeles')).toBe('catalogos')
    expect(settingsTab('papeles', true)).toBe('papeles')
  })
})

describe('catalogUsage', () => {
  it('cuenta procedimientos en las líneas de las órdenes', () => {
    const p = s.catalogs.procedures[0].id
    expect(catalogUsage(s, 'procedures', p)).toBe(s.orders.reduce((a, o) => a + o.lines.filter((l) => l.procedure === p).length, 0))
  })

  it('cuenta motivos de reproceso, de retiro, proveedores y ubicaciones en sus registros', () => {
    const r = s.catalogs.reasons[0].id
    expect(catalogUsage(s, 'reasons', r)).toBe(s.reprocesses.filter((x) => x.reason === r).length)
    const rr = s.catalogs.retireReasons[0]?.id ?? 'x'
    expect(catalogUsage(s, 'retireReasons', rr)).toBe(s.discs.filter((d) => d.retireReason === rr).length)
    const sup = s.catalogs.suppliers[0]?.id ?? 'x'
    expect(catalogUsage(s, 'suppliers', sup)).toBe(s.discs.filter((d) => d.supplier === sup).length)
    expect(catalogUsage(s, 'locations', 'x')).toBe(s.discs.filter((d) => d.location === 'x').length)
  })

  it('las características cuentan discos y referencias que las usan', () => {
    const m = s.catalogs.materials[0].id
    expect(catalogUsage(s, 'materials', m)).toBe(s.discs.filter((d) => d.material === m).length + s.catalogs.references.filter((r) => r.material === m).length)
  })

  it('áreas y referencias cuentan solo discos', () => {
    const a = s.catalogs.areas[0].id
    expect(catalogUsage(s, 'areas', a)).toBe(s.discs.filter((d) => d.area === a).length)
    const ref = s.catalogs.references[0].id
    expect(catalogUsage(s, 'references', ref)).toBe(s.discs.filter((d) => d.reference === ref).length)
  })
})

describe('newCatalogItem', () => {
  it('procedimientos requieren fresado por defecto; referencias traen sus características vacías', () => {
    expect(newCatalogItem('procedures')).toMatchObject({ id: '', name: '', active: true, requiresMilling: true })
    expect(newCatalogItem('references')).toMatchObject({ material: '', brand: '', type: '', diameter: '', thickness: '', color: '', code: '' })
    expect(newCatalogItem('colors')).toEqual({ id: '', name: '', active: true })
  })
})

describe('parseMinStock', () => {
  it('vacío es «usar el general» salvo que se exija valor; negativos o texto no valen', () => {
    expect(parseMinStock('')).toEqual({ ok: true, value: undefined })
    expect(parseMinStock(undefined)).toEqual({ ok: true, value: undefined })
    expect(parseMinStock('', true)).toEqual({ ok: false })
    expect(parseMinStock('3.7')).toEqual({ ok: true, value: 3 })
    expect(parseMinStock('-1')).toEqual({ ok: false })
    expect(parseMinStock('abc')).toEqual({ ok: false })
    expect(parseMinStock(0)).toEqual({ ok: true, value: 0 })
  })
})

describe('validateReference', () => {
  const r = s.catalogs.references[0]

  it('exige todas las características', () => {
    expect(validateReference(s, { ...r, id: '', color: '' })).toBe('Completa material, marca, tipo, diámetro, altura y color.')
  })

  it('no deja duplicar una combinación existente, salvo la misma referencia', () => {
    expect(validateReference(s, { ...r, id: '' })).toMatch(/^Ya existe la referencia /)
    expect(validateReference(s, r)).toBeNull()
  })
})

describe('validateCatalogName', () => {
  const c = s.catalogs.colors[0]
  it('exige nombre y no deja repetirlo (sin distinguir mayúsculas)', () => {
    expect(validateCatalogName(s, 'colors', { id: '', name: '  ' })).toEqual({ error: 'Escribe un nombre.' })
    expect(validateCatalogName(s, 'colors', { id: '', name: c.name.toUpperCase() })).toEqual({ error: 'Ya existe una opción con ese nombre.' })
    expect(validateCatalogName(s, 'colors', { id: c.id, name: ` ${c.name} ` })).toEqual({ name: c.name })
  })
})

describe('validatePasswordChange', () => {
  it('pide la actual, 8 caracteres con un número y que coincidan', () => {
    expect(validatePasswordChange('', 'nueva1234', 'nueva1234')).toBe('Escribe tu contraseña actual.')
    expect(validatePasswordChange('a', 'corta1', 'corta1')).toMatch(/al menos 8 caracteres/)
    expect(validatePasswordChange('a', 'sinnumeros', 'sinnumeros')).toMatch(/al menos 8 caracteres/)
    expect(validatePasswordChange('a', 'nueva1234', 'otra12345')).toBe('Las contraseñas no coinciden.')
    expect(validatePasswordChange('a', 'nueva1234', 'nueva1234')).toBeNull()
  })
})
