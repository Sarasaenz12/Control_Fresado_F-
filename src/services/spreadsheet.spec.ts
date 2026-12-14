import { describe, expect, it } from 'vitest'
import readXlsxFile from 'read-excel-file/node'
import writeXlsxFile from 'write-excel-file/node'
import { addSheet, buildSheets, headersOf, newWorkbook, parseCsv, readCsvText, rowsFromMatrix } from './spreadsheet'

describe('parseCsv', () => {
  it('lee comillas, comas y saltos de línea dentro de comillas', () => {
    expect(parseCsv('a,b\r\n"x, y","línea 1\nlínea 2"\n"di ""hola""",3')).toEqual([
      ['a', 'b'],
      ['x, y', 'línea 1\nlínea 2'],
      ['di "hola"', '3'],
    ])
  })
  it('detecta punto y coma y tabulador, y quita el BOM', () => {
    expect(parseCsv('﻿a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })
  it('no inventa una fila vacía al final', () => {
    expect(parseCsv('a,b\n1,2\n')).toHaveLength(2)
  })
})

describe('rowsFromMatrix', () => {
  it('usa la primera fila como encabezado y descarta las filas vacías', () => {
    expect(rowsFromMatrix([['Fecha', 'Cantidad'], ['2026-12-01', 3], [null, ''], ['x']])).toEqual([
      { Fecha: '2026-12-01', Cantidad: '3' },
      { Fecha: 'x', Cantidad: '' },
    ])
  })
  it('convierte las fechas a AAAA-MM-DD sin reinterpretarlas', () => {
    expect(rowsFromMatrix([['F'], [new Date(Date.UTC(2026, 11, 5))]])).toEqual([{ F: '2026-12-05' }])
  })
  it('numera encabezados repetidos o vacíos', () => {
    expect(
      rowsFromMatrix([
        ['A', 'A', ''],
        [1, 2, 3],
      ]),
    ).toEqual([{ A: '1', A_2: '2', 'Columna 3': '3' }])
  })
})

describe('readCsvText', () => {
  it('devuelve filas por encabezado', () => {
    expect(readCsvText('disco,cantidad\nZR-1,2')).toEqual([{ disco: 'ZR-1', cantidad: '2' }])
  })
})

describe('hojas de salida', () => {
  it('las columnas salen en orden de aparición, incluso si aparecen después', () => {
    expect(headersOf([{ a: 1 }, { b: 2, a: 3 }])).toEqual(['a', 'b'])
  })
  it('un libro acumula sus hojas', () => {
    const wb = newWorkbook()
    addSheet(wb, 'Uno', [{ a: 1 }])
    expect(wb.sheets).toEqual([{ name: 'Uno', rows: [{ a: 1 }] }])
  })
})

describe('ida y vuelta por un .xlsx real', () => {
  it('lo que se escribe se lee igual: encabezados, números, vacíos y nombres de hoja', async () => {
    const wb = newWorkbook()
    addSheet(wb, 'Fresados', [
      { Orden: '00123', Cantidad: 3, Nota: '' },
      { Orden: '00124', Cantidad: 5, Nota: 'urgente' },
    ])
    addSheet(wb, 'Filtros', [{ Filtro: 'Sin filtros', Valor: '' }])
    const bytes = await writeXlsxFile(buildSheets(wb) as never).toBuffer()
    const sheets = await readXlsxFile(Buffer.from(bytes))
    expect(sheets.map((x) => x.sheet)).toEqual(['Fresados', 'Filtros'])
    expect(rowsFromMatrix(sheets[0].data as unknown[][])).toEqual([
      { Orden: '00123', Cantidad: '3', Nota: '' },
      { Orden: '00124', Cantidad: '5', Nota: 'urgente' },
    ])
  })
})
