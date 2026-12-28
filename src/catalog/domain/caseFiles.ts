// ===== Los archivos del caso: qué se acepta (puro). El servidor vuelve a revisarlos por dentro =====

const EXTENSIONS = ['stl', 'ply', 'obj', 'zip', 'pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic']
export const CASE_ACCEPT = EXTENSIONS.map((e) => `.${e}`).join(',')
export const MAX_CASE_FILES = 20
const MAX_BYTES = 100 * 1024 * 1024

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`

const extensionOf = (name: string) => name.split('.').pop()!.toLowerCase()

/** Un escaneo en tres dimensiones, no una foto ni un PDF. */
export const isScan = (name: string) => ['stl', 'ply', 'obj', 'zip'].includes(extensionOf(name))

/** Separa los que sirven de los que no, y dice por qué. */
export function checkFiles<F extends { name: string; size: number }>(files: F[], already: number) {
  const accepted: F[] = []
  const rejected: string[] = []
  for (const file of files) {
    if (!file.name.includes('.') || !EXTENSIONS.includes(extensionOf(file.name)))
      rejected.push(`«${file.name}» no se puede subir: aceptamos STL, PLY, OBJ, ZIP, PDF y fotos.`)
    else if (file.size === 0) rejected.push(`«${file.name}» está vacío.`)
    else if (file.size > MAX_BYTES) rejected.push(`«${file.name}» pesa ${fileSize(file.size)}; el máximo es 100 MB.`)
    else if (already + accepted.length >= MAX_CASE_FILES) rejected.push(`«${file.name}» no cabe: el máximo es ${MAX_CASE_FILES} archivos.`)
    else accepted.push(file)
  }
  return { accepted, rejected }
}
