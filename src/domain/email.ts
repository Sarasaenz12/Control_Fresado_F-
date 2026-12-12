/**
 * ¿Parece un correo? Una sola `@`, sin espacios, y un punto en el dominio que no esté al inicio ni al final.
 * Se hace por pasos (no con una expresión regular con retroceso) para que el costo sea siempre lineal.
 */
export function isEmail(value: string): boolean {
  if (/\s/.test(value)) return false
  const at = value.indexOf('@')
  if (at < 1 || at !== value.lastIndexOf('@')) return false
  const domain = value.slice(at + 1)
  const dot = domain.lastIndexOf('.')
  return dot > 0 && dot < domain.length - 1
}
