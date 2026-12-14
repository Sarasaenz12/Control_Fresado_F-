// ===== Errores de la API traducidos a mensajes en español =====
// El backend responde SIEMPRE con { status, code, message, details? } (ver su docs/seguridad.md).

/** Forma única de error del backend. */
export interface ErrorBody {
  status: number
  code: string
  message: string
  details?: unknown
}

export class ApiError extends Error {
  constructor(
    /** Estado HTTP; 0 si no hubo respuesta (sin red, servidor caído). */
    readonly status: number,
    /** Código estable del backend (`VALIDATION`, `EMAIL_TAKEN`…) o `NETWORK_ERROR`. */
    readonly code: string,
    /** Mensaje listo para mostrar a la persona, en español. */
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  /** La sesión ya no sirve: hay que volver a iniciar sesión. */
  get isSessionExpired() {
    return this.status === 401 && this.code !== 'INVALID_CREDENTIALS'
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export const isErrorBody = (v: unknown): v is ErrorBody =>
  isRecord(v) && typeof v.status === 'number' && typeof v.code === 'string' && typeof v.message === 'string'

/** «campo: mensaje» por cada problema de validación (400 VALIDATION). */
function validationSummary(details: unknown): string {
  if (!Array.isArray(details)) return ''
  const lines = details
    .filter((d): d is { field: string; message: string } => isRecord(d) && typeof d.message === 'string')
    .map((d) => (typeof d.field === 'string' && d.field !== '(body)' ? `${d.field}: ${d.message}` : d.message))
  return lines.join(' · ')
}

function retryAfter(details: unknown): number | undefined {
  return isRecord(details) && typeof details.retryAfterSeconds === 'number' ? details.retryAfterSeconds : undefined
}

/**
 * Mensaje para la persona según el estado y el código. Los errores de negocio (400/409/422 con código propio)
 * ya vienen en español desde el backend y se muestran tal cual; el resto se traduce aquí.
 */
export function messageFor(body: ErrorBody): string {
  const { status, code, message, details } = body
  if (status >= 500) return 'El servidor tuvo un problema. Intenta de nuevo; si sigue, avisa a soporte.'
  if (status === 401) {
    return code === 'INVALID_CREDENTIALS' ? 'Correo o contraseña incorrectos.' : 'Tu sesión venció. Inicia sesión de nuevo.'
  }
  if (status === 403) return 'No tienes permiso para hacer esto.'
  if (status === 404) return message || 'No se encontró lo que buscas.'
  if (status === 429) {
    const secs = retryAfter(details)
    return secs ? `Demasiados intentos. Intenta de nuevo en ${secs} segundos.` : 'Demasiadas solicitudes. Espera un momento e intenta de nuevo.'
  }
  if (status === 400 && code === 'VALIDATION') {
    const summary = validationSummary(details)
    return summary ? `Revisa los datos: ${summary}` : 'Revisa los datos enviados.'
  }
  if (status === 409) return message || 'Esto choca con el estado actual. Actualiza e intenta de nuevo.'
  return message || 'No se pudo completar la acción.'
}

export const networkError = () => new ApiError(0, 'NETWORK_ERROR', 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')

/** Convierte cualquier cosa que falle al llamar a la API en un `ApiError` con mensaje en español. */
export function toApiError(error: unknown, status?: number): ApiError {
  if (error instanceof ApiError) return error
  if (isErrorBody(error)) return new ApiError(error.status, error.code, messageFor(error), error.details)
  if (status !== undefined && status > 0) {
    const body: ErrorBody = { status, code: status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR', message: '' }
    return new ApiError(status, body.code, messageFor(body))
  }
  return networkError()
}
