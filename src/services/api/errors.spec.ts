import { describe, expect, it } from 'vitest'
import { ApiError, messageFor, networkError, toApiError } from './errors'

const body = (status: number, code: string, message = 'texto del servidor', details?: unknown) => ({ status, code, message, details })

describe('messageFor', () => {
  it('400 de validación lista cada campo', () => {
    const msg = messageFor(
      body(400, 'VALIDATION', 'x', [
        { field: 'email', message: 'Correo inválido' },
        { field: '(body)', message: 'Falta el cuerpo' },
      ]),
    )
    expect(msg).toBe('Revisa los datos: email: Correo inválido · Falta el cuerpo')
  })
  it('400 de validación sin detalles cae a un mensaje genérico', () => {
    expect(messageFor(body(400, 'VALIDATION'))).toBe('Revisa los datos enviados.')
  })
  it('401 distingue credenciales incorrectas de sesión vencida', () => {
    expect(messageFor(body(401, 'INVALID_CREDENTIALS'))).toBe('Correo o contraseña incorrectos.')
    expect(messageFor(body(401, 'UNAUTHENTICATED'))).toBe('Tu sesión venció. Inicia sesión de nuevo.')
  })
  it('403, 404 y 409', () => {
    expect(messageFor(body(403, 'FORBIDDEN'))).toBe('No tienes permiso para hacer esto.')
    expect(messageFor(body(404, 'NOT_FOUND', 'La orden no existe.'))).toBe('La orden no existe.')
    expect(messageFor(body(409, 'EMAIL_TAKEN', 'Ya existe un usuario con ese correo.'))).toBe('Ya existe un usuario con ese correo.')
  })
  it('429 con y sin tiempo de espera', () => {
    expect(messageFor(body(429, 'TOO_MANY_ATTEMPTS', 'x', { retryAfterSeconds: 90 }))).toBe('Demasiados intentos. Intenta de nuevo en 90 segundos.')
    expect(messageFor(body(429, 'TOO_MANY_REQUESTS'))).toContain('Demasiadas solicitudes')
  })
  it('5xx no muestra detalles internos', () => {
    const msg = messageFor(body(500, 'INTERNAL', 'stack secreto'))
    expect(msg).not.toContain('secreto')
    expect(msg).toContain('problema')
  })
  it('los errores de negocio 4xx muestran el mensaje del backend', () => {
    expect(messageFor(body(422, 'LAST_ADMIN', 'Debe quedar al menos un administrador activo.'))).toBe('Debe quedar al menos un administrador activo.')
  })
})

describe('toApiError', () => {
  it('convierte el cuerpo de error del backend', () => {
    const e = toApiError(body(409, 'EMAIL_TAKEN', 'Ya existe.'))
    expect(e).toBeInstanceOf(ApiError)
    expect(e).toMatchObject({ status: 409, code: 'EMAIL_TAKEN', message: 'Ya existe.' })
  })
  it('un estado sin cuerpo reconocible usa el estado', () => {
    expect(toApiError(undefined, 502).message).toContain('problema')
    expect(toApiError('<html>', 403).message).toBe('No tienes permiso para hacer esto.')
  })
  it('sin respuesta es un error de red', () => {
    expect(toApiError(new TypeError('Failed to fetch'))).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(networkError().message).toContain('conexión')
  })
  it('isSessionExpired solo para 401 que no son credenciales', () => {
    expect(new ApiError(401, 'UNAUTHENTICATED', 'x').isSessionExpired).toBe(true)
    expect(new ApiError(401, 'INVALID_CREDENTIALS', 'x').isSessionExpired).toBe(false)
    expect(new ApiError(403, 'FORBIDDEN', 'x').isSessionExpired).toBe(false)
  })
})
