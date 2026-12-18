import { describe, expect, it } from 'vitest'
import { buildSeed, DEMO_IMPORT_CSV } from '../data/seed'
import type { AppState } from '../models/types'
import { classifyMillingRows, millingImportPlan, missingMillingFields, suggestMillingMapping, type MillingRow } from './millingImport'

const s = buildSeed()
const disc = s.discs.find((d) => d.status === 'en_uso')!
const proc = s.catalogs.procedures.find((p) => p.requiresMilling)!
const HEADERS = ['Marca temporal', 'Fecha de fresado', 'Número de orden', 'Paciente', 'Doctor', 'Procedimiento', 'Cantidad', 'Disco', 'Material']
const map = suggestMillingMapping(HEADERS)
const row = (p: Partial<Record<string, string>> = {}) => ({
  'Marca temporal': '02/03/2026 10:00',
  'Fecha de fresado': '01/03/2026',
  'Número de orden': '',
  Paciente: 'Paciente ficticio',
  Doctor: '',
  Procedimiento: proc.name,
  Cantidad: '2',
  Disco: disc.id,
  Material: '',
  ...p,
})

describe('suggestMillingMapping y missingMillingFields', () => {
  it('relaciona cada campo con su columna sin repetirlas', () => {
    expect(map).toMatchObject({ registro: 'Marca temporal', fecha: 'Fecha de fresado', orden: 'Número de orden', disco: 'Disco', cantidad: 'Cantidad' })
    expect(missingMillingFields(map)).toEqual([])
  })
  it('lista los obligatorios sin columna', () => {
    expect(missingMillingFields({}).map((f) => f.id)).toEqual(['fecha', 'procedimiento', 'cantidad', 'disco'])
  })
})

describe('classifyMillingRows', () => {
  it('una fila completa con disco y procedimiento conocidos es válida (sin orden: histórico)', () => {
    const [r] = classifyMillingRows(s, [row()], map)
    expect(r.status).toBe('valido')
    expect(r.issues).toEqual(['Sin orden digital: registro histórico'])
    expect(r.data).toMatchObject({ date: '2026-03-01', reg: '2026-03-02', proc: proc.id, qty: 2, disc: disc.id, patient: 'Paciente ficticio' })
  })

  it('una orden física que no existe se conserva como referencia', () => {
    const [r] = classifyMillingRows(s, [row({ 'Número de orden': 'F-1' })], map)
    expect(r.issues).toEqual(['Orden física F-1: se conserva como referencia, sin crear orden'])
  })

  it('faltantes: incompleto con cada motivo', () => {
    const [r] = classifyMillingRows(s, [row({ 'Fecha de fresado': 'ayer', Procedimiento: '', Cantidad: '0', Disco: '' })], map)
    expect(r.status).toBe('incompleto')
    expect(r.issues).toEqual(['Sin fecha de fresado', 'Sin procedimiento', 'Sin cantidad válida', 'Sin número de disco'])
  })

  it('procedimiento o disco desconocidos quedan en revisión', () => {
    const [r] = classifyMillingRows(s, [row({ Procedimiento: 'Algo raro', Disco: 'ZZ-999' })], map)
    expect(r.status).toBe('revision')
    expect(r.issues[0]).toBe('Procedimiento desconocido: «Algo raro»')
    expect(r.issues[1]).toMatch(/no registrado/)
  })

  it('una fila repetida en el archivo o ya registrada es duplicada', () => {
    const rows = classifyMillingRows(s, [row(), row()], map)
    expect(rows.map((r) => r.status)).toEqual(['valido', 'duplicado'])
    expect(rows[1].issues).toEqual(['Fila repetida en el archivo'])
    const rec = { id: 'h1', orderId: null, lineId: null, procedure: proc.id, discId: disc.id, qty: 2, registeredAt: '2026-03-01T12:00:00', source: 'historico' }
    const st = { ...s, records: [...s.records, rec] } as AppState
    expect(classifyMillingRows(st, [row()], map)[0]).toMatchObject({ status: 'duplicado', issues: ['Ya existe en el aplicativo'] })
  })

  it('una orden del aplicativo con ese fresado ya registrado es duplicada', () => {
    const r0 = s.records.find((r) => r.orderId && /^\d{5}$/.test(r.orderId) && !r.voided)
    if (!r0) return
    const p = s.catalogs.procedures.find((x) => x.id === r0.procedure)!
    const [r] = classifyMillingRows(
      s,
      [row({ 'Número de orden': r0.orderId!, Procedimiento: p.name, Cantidad: String(r0.qty), 'Fecha de fresado': '05/05/2020' })],
      map,
    )
    expect(r).toMatchObject({ status: 'duplicado', issues: [`Ya registrado en la orden ${r0.orderId}`] })
  })

  it('el archivo de demostración se clasifica entero', () => {
    const lines = DEMO_IMPORT_CSV.trim().split('\n')
    const hs = lines[0].split(',')
    const raw = lines.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [hs[i], v])))
    expect(classifyMillingRows(s, raw, suggestMillingMapping(hs))).toHaveLength(raw.length)
  })
})

describe('millingImportPlan', () => {
  it('crea registros históricos de las filas válidas y el resumen del lote', () => {
    const rows: MillingRow[] = classifyMillingRows(s, [row({ 'Número de orden': 'F-1', Doctor: 'Dr. Ficticio' }), row(), row({ Disco: '' })], map)
    let n = 0
    const { records, batch } = millingImportPlan(rows, { source: 'csv', fileName: 'h.csv', now: '2026-12-18T10:00:00', newId: (p) => p + ++n })
    expect(records).toHaveLength(2)
    expect(records[0]).toMatchObject({
      id: 'R1',
      orderId: null,
      lineId: null,
      procedure: proc.id,
      discId: disc.id,
      qty: 2,
      registeredAt: '2026-03-02T12:00:00',
      milledAt: '2026-03-01',
      source: 'historico',
      historicSource: 'CSV · h.csv · fila 2',
      notes: 'Orden de referencia: F-1 · Paciente: Paciente ficticio · Doctor: Dr. Ficticio',
    })
    expect(batch).toEqual({
      id: 'IM3',
      at: '2026-12-18T10:00:00',
      source: 'CSV',
      fileName: 'h.csv',
      found: 3,
      valid: 2,
      duplicates: 0,
      incomplete: 1,
      imported: 2,
      review: 1,
    })
  })

  it('sin marca temporal usa la fecha de fresado; sin notas no guarda notas; Google Sheets y Excel', () => {
    const rows = classifyMillingRows(s, [row({ 'Marca temporal': '', Paciente: '' })], map)
    const p = millingImportPlan(rows, { source: 'sheets', fileName: 'f', now: 'x', newId: (x) => x })
    expect(p.records[0]).toMatchObject({ registeredAt: '2026-03-01T12:00:00', notes: undefined, historicSource: 'Google Sheets · f · fila 2' })
    expect(millingImportPlan([], { source: 'excel', fileName: 'f', now: 'x', newId: (x) => x }).batch.source).toBe('Excel')
  })
})
