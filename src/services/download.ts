// ===== Guardar en el equipo un archivo que llegó del servidor (PDF, Excel) =====

/** Descarga el archivo con ese nombre y libera la memoria del enlace temporal. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
