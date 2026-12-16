import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { DEMO_NUEVO_CSV, DEMO_SALIDA_CSV } from '../data/importDemo'
import { readCsvText } from '../services/spreadsheet'
import { FIELDS, SHEETS, buildImportCommit, parseDate, suggestMapping, validateImportRows } from './inventoryImport'

const s = buildSeed()
const salida = readCsvText(DEMO_SALIDA_CSV)
const nuevo = readCsvText(DEMO_NUEVO_CSV)
const mapSalida = suggestMapping(Object.keys(salida[0]))
const mapNuevo = suggestMapping(Object.keys(nuevo[0]))

describe('parseDate', () => {
  it('lee dd/mm/aaaa y aaaa-mm-dd; lo demás queda vacío (no se inventa)', () => {
    expect(parseDate('02/11/2026')).toBe('2026-11-02')
    expect(parseDate('2/3/2026')).toBe('2026-03-02')
    expect(parseDate('2026-11-02')).toBe('2026-11-02')
    expect(parseDate('noviembre')).toBe('')
    expect(parseDate(undefined)).toBe('')
  })
})

describe('suggestMapping', () => {
  it('relaciona cada columna con su campo y no repite columnas', () => {
    expect(mapSalida).toMatchObject({ numero: 'Número de disco', referencia: 'Referencia', marca: 'Marca', area: 'Área', recibe: 'Recibe', estado: 'Estado' })
    const cols = Object.values(mapSalida)
    expect(new Set(cols).size).toBe(cols.length)
    expect(mapNuevo).toMatchObject({ fecha_ingreso: 'Fecha de ingreso', proveedor: 'Proveedor', cantidad: 'Cantidad' })
  })

  it('un encabezado desconocido no se asigna a nada', () => {
    expect(Object.values(suggestMapping(['Columna rara']))).toEqual([])
  })

  it('hay hojas de ambos tipos y campos únicos', () => {
    expect(new Set(SHEETS.map((x) => x.kind))).toEqual(new Set(['salida', 'nuevo']))
    expect(new Set(FIELDS.map((f) => f.id)).size).toBe(FIELDS.length)
  })
})

describe('validateImportRows · hoja de salida', () => {
  const rows = validateImportRows(s, salida, mapSalida, 'columna', 'salida')

  it('devuelve una fila por cada fila del archivo', () => {
    expect(rows).toHaveLength(salida.length)
  })

  it('la fila repetida se marca duplicada y se omite', () => {
    expect(rows[6]).toMatchObject({ status: 'duplicado', issues: ['Fila repetida en el archivo'] })
  })

  it('estado vacío en hoja de salida queda en revisión: no se deduce', () => {
    expect(rows[5].status).toBe('revision')
    expect(rows[5].issues.join(' ')).toMatch(/Estado vacío/)
  })

  it('fecha final anterior al inicio queda en revisión', () => {
    expect(rows[4].status).toBe('revision')
    expect(rows[4].issues.join(' ')).toMatch(/anterior a la fecha de inicio/)
  })

  it('referencia inexistente en el catálogo queda en revisión con un aviso', () => {
    expect(rows[7].status).toBe('revision')
    expect(rows[7].issues.join(' ')).toMatch(/no existe en el catálogo|ambigua/)
  })

  it('un disco sin número se importa avisando que quedará pendiente de número', () => {
    const ok = rows.find((r) => r.status === 'nuevo' && r.plan?.kind === 'disc' && !r.plan.number)!
    expect(ok.notes.join(' ')).toMatch(/Sin número/)
  })

  it('con estado fijo («todos en uso») ignora la columna Estado', () => {
    const r = validateImportRows(s, salida, mapSalida, 'en_uso', 'salida')
    expect(r[5].issues.join(' ')).not.toMatch(/Estado vacío/)
  })

  it('un número repetido con datos distintos se marca en revisión', () => {
    const dup = [{ ...salida[0] }, { ...salida[0], Observaciones: 'otra nota' }]
    const r = validateImportRows(s, dup, mapSalida, 'columna', 'salida')
    expect(r[1].status).toBe('revision')
    expect(r[1].issues.join(' ')).toMatch(/aparece en varias filas/)
  })

  it('cantidad distinta de 1 en hoja de salida se rechaza', () => {
    const r = validateImportRows(s, [{ ...salida[0], Cantidad: '3' }], { ...mapSalida, cantidad: 'Cantidad' }, 'columna', 'salida')
    expect(r[0].issues.join(' ')).toMatch(/un solo disco/)
  })

  it('nunca modifica el estado de la app', () => {
    const before = JSON.stringify(s)
    validateImportRows(s, salida, mapSalida, 'columna', 'salida')
    expect(JSON.stringify(s)).toBe(before)
  })
})

describe('validateImportRows · hoja de discos nuevos', () => {
  const rows = validateImportRows(s, nuevo, mapNuevo, 'columna', 'nuevo')

  it('sin estado en hoja nueva se asume disponible y arma el plan de existencias', () => {
    const ok = rows.find((r) => r.status === 'nuevo')!
    expect(ok.plan).toMatchObject({ kind: 'stock' })
    expect((ok.plan as { qty: number }).qty).toBeGreaterThan(0)
  })

  it('sin fecha de ingreso o con cantidad 0 queda en revisión', () => {
    expect(rows[2].status).toBe('revision')
    expect(rows[2].issues.join(' ')).toMatch(/Sin fecha de ingreso/)
    expect(rows[4].status).toBe('revision')
    expect(rows[4].issues.join(' ')).toMatch(/Cantidad no válida/)
  })

  it('un proveedor fuera del catálogo se avisa en las notas, sin inventarlo', () => {
    const r = validateImportRows(s, [{ ...nuevo[0], Proveedor: 'Proveedor inexistente' }], mapNuevo, 'columna', 'nuevo')[0]
    expect(r.status).toBe('nuevo')
    expect(r.notes.join(' ')).toMatch(/Proveedor «Proveedor inexistente»/)
    expect((r.plan as { supplier?: string }).supplier).toBeUndefined()
  })
})

describe('buildImportCommit', () => {
  const rowsNuevo = validateImportRows(s, nuevo, mapNuevo, 'columna', 'nuevo')
  const rowsSalida = validateImportRows(s, salida, mapSalida, 'columna', 'salida')
  const NOW = '2026-12-15T10:00:00'

  const commit = (rows: ReturnType<typeof validateImportRows>, file: string) => {
    const ids = Array.from({ length: 50 }, (_, i) => `U-T${i}`)
    return buildImportCommit(s, rows, ids, file, NOW, '2026-12-15')
  }

  it('los ingresos crean una unidad disponible por disco y un movimiento por fila', () => {
    const c = commit(rowsNuevo, 'Zirconio nuevo ST')
    const okRows = rowsNuevo.filter((r) => r.status === 'nuevo' && r.plan?.kind === 'stock')
    expect(c.units).toBe(okRows.reduce((a, r) => a + (r.plan as { qty: number }).qty, 0))
    expect(c.discs).toHaveLength(c.units)
    expect(c.discs.every((d) => d.status === 'disponible' && d.origin === 'ingreso')).toBe(true)
    expect(c.movements.filter((m) => m.type === 'ingreso')).toHaveLength(okRows.length)
    expect(c.discs[0].notes).toContain('Zirconio nuevo ST · fila')
  })

  it('los discos históricos no suman existencias y conservan los valores originales', () => {
    const c = commit(rowsSalida, 'Salida de zirconio')
    const hist = c.discs.filter((d) => d.origin === 'historico')
    expect(c.units).toBe(0)
    expect(hist.every((d) => d.status !== 'disponible')).toBe(true)
    expect(hist[0].notes).toContain('Valores originales:')
    expect(c.created).toBe(hist.length)
  })

  it('las filas en revisión y duplicadas no se importan', () => {
    const c = commit(rowsSalida, 'Salida de zirconio')
    const importable = rowsSalida.filter((r) => (r.status === 'nuevo' || r.status === 'vincula') && r.plan).length
    expect(c.discs.length + c.updates.length).toBe(importable)
  })

  it('las filas que vinculan un disco existente lo actualizan sin duplicarlo', () => {
    const existing = s.discs.find((d) => d.number && d.status === 'en_uso')!
    const rows = validateImportRows(
      s,
      [{ 'Número de disco': existing.number!, Estado: 'Retirado', Referencia: '', 'Fecha final': '31/12/2026' }],
      suggestMapping(['Número de disco', 'Estado', 'Referencia', 'Fecha final']),
      'columna',
      'salida',
    )
    expect(rows[0].status).toBe('vincula')
    const c = commit(rows, 'Salida de zirconio')
    expect(c.discs).toHaveLength(0)
    expect(c.updates).toEqual([{ id: existing.id, patch: expect.objectContaining({ status: 'retirado', finishedAt: '2026-12-31' }) }])
    expect(c.movements[0]).toMatchObject({ type: 'importacion', fromStatus: 'en_uso', toStatus: 'retirado' })
    expect(c.linked).toBe(1)
  })
})
