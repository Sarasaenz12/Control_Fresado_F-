import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { applyCatalogUpsert, applyChartDelete, applyChartSave, applySettings } from './settingsOps'

const base = buildSeed()

describe('applyCatalogUpsert', () => {
  it('agrega una opción nueva y la audita como «Nueva opción»', () => {
    const st = applyCatalogUpsert(base, 'brands', { id: 'B-TEST', name: 'Marca ficticia', active: true })
    expect(st.catalogs.brands.at(-1)).toMatchObject({ id: 'B-TEST', name: 'Marca ficticia' })
    expect(st.audit.at(-1)).toMatchObject({ type: 'catalogo', title: 'Catálogo actualizado: Marca ficticia', detail: 'Nueva opción' })
  })

  it('edita una opción existente sin cambiar la cantidad', () => {
    const b = base.catalogs.brands[0]
    const st = applyCatalogUpsert(base, 'brands', { ...b, name: 'Renombrada' })
    expect(st.catalogs.brands).toHaveLength(base.catalogs.brands.length)
    expect(st.catalogs.brands.find((x) => x.id === b.id)!.name).toBe('Renombrada')
    expect(st.audit.at(-1)!.detail).toBe('Editado')
  })

  it('al desactivar lo audita como «Desactivado»', () => {
    const b = base.catalogs.brands[0]
    const st = applyCatalogUpsert(base, 'brands', { ...b, active: false })
    expect(st.audit.at(-1)!.detail).toBe('Desactivado')
  })

  it('en referencias recalcula el nombre a partir del diámetro, grosor y color', () => {
    const ref = base.catalogs.references[0]
    const st = applyCatalogUpsert(base, 'references', { ...ref, name: 'nombre viejo' })
    expect(st.catalogs.references.find((r) => r.id === ref.id)!.name).not.toBe('nombre viejo')
  })

  it('no modifica el estado recibido', () => {
    const before = JSON.stringify(base)
    applyCatalogUpsert(base, 'brands', { id: 'B-X', name: 'x', active: true })
    expect(JSON.stringify(base)).toBe(before)
  })
})

describe('gráficas', () => {
  const chart = { id: 'C1', name: 'Gráfica', metric: 'unidades', dimension: 'procedimiento', type: 'barras', granularity: 'mes' } as never

  it('guardar agrega y luego reemplaza por id', () => {
    const a = applyChartSave(base, chart)
    expect(a.charts).toHaveLength(1)
    const b = applyChartSave(a, { ...(chart as object), name: 'Otra' } as never)
    expect(b.charts).toHaveLength(1)
    expect(b.charts[0].name).toBe('Otra')
  })

  it('eliminar quita solo esa gráfica', () => {
    const a = applyChartSave(base, chart)
    expect(applyChartDelete(a, 'C1').charts).toHaveLength(0)
  })
})

describe('applySettings', () => {
  it('mezcla el parche sin perder los demás ajustes', () => {
    const st = applySettings(base, { density: 'compacta' })
    expect(st.settings.density).toBe('compacta')
    expect(st.settings.dateFormat).toBe(base.settings.dateFormat)
  })
})
