import { describe, expect, it } from 'vitest'
import { checkFiles, fileSize, isScan } from './caseFiles'

const MB = 1024 * 1024
const check = (name: string, size = MB, already = 0) => checkFiles([{ name, size }], already)

describe('archivos del caso', () => {
  it('acepta escaneos, fotos y PDF, sin importar las mayúsculas', () => {
    for (const name of ['superior.STL', 'caso.zip', 'foto.HEIC', 'orden.pdf']) expect(check(name).rejected).toEqual([])
  })

  it('dice por qué no recibe un archivo', () => {
    expect(check('programa.exe').rejected[0]).toContain('no se puede subir')
    expect(check('stl').rejected[0]).toContain('no se puede subir')
    expect(check('a.stl', 0).rejected[0]).toContain('vacío')
    expect(check('a.stl', 101 * MB).rejected[0]).toContain('101,0 MB')
    expect(check('a.stl', MB, 20).rejected[0]).toContain('20 archivos')
  })

  it('distingue un escaneo de una foto y muestra el peso', () => {
    expect([isScan('a.stl'), isScan('a.jpg')]).toEqual([true, false])
    expect([fileSize(10), fileSize(2.5 * MB)]).toEqual(['1 KB', '2,5 MB'])
  })
})
