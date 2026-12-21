// ===== Documento de la factura de un ingreso: qué archivo se acepta (puro) =====
// Es una ayuda para no enviar en vano: el servidor vuelve a validar el tipo por su contenido y el tamaño por su límite.
import { fileSize } from './reviewDocsApi'

/** Tamaño máximo por defecto del servidor (`MAX_UPLOAD_BYTES`, 5 MB). */
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024

const TYPES = ['application/pdf', 'image/png', 'image/jpeg']
const EXTENSION = /\.(pdf|png|jpe?g)$/i

/** Tipos que ofrece el selector de archivos. */
export const ATTACHMENT_ACCEPT = TYPES.join(',')

/** Mensaje para la persona si el archivo no sirve; `null` si se puede subir. */
export function attachmentError(file: { name: string; type: string; size: number } | null): string | null {
  if (!file) return 'Elige el documento de la factura (PDF o imagen).'
  if (!TYPES.includes(file.type) && !EXTENSION.test(file.name)) return 'Solo se aceptan PDF, PNG o JPG.'
  if (file.size === 0) return 'El archivo está vacío.'
  return file.size > ATTACHMENT_MAX_BYTES ? `El archivo pesa ${fileSize(file.size)}; el máximo es 5 MB.` : null
}

/** `F-120.pdf · 2 KB`. */
export const attachmentLabel = (a: { name: string; size: number }) => `${a.name} · ${fileSize(a.size)}`
