import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/errors'
import { createQueryClient, retryDelay, shouldRetry } from './queryClient'

describe('shouldRetry', () => {
  it('reintenta sin red y ante 5xx, hasta 2 veces', () => {
    const network = new ApiError(0, 'NETWORK_ERROR', 'x')
    const server = new ApiError(503, 'SERVER_ERROR', 'x')
    expect(shouldRetry(0, network)).toBe(true)
    expect(shouldRetry(1, server)).toBe(true)
    expect(shouldRetry(2, server)).toBe(false)
  })
  it('no reintenta un 4xx: repetirlo no lo cambia', () => {
    for (const status of [400, 401, 403, 404, 409, 429]) {
      expect(shouldRetry(0, new ApiError(status, 'X', 'x'))).toBe(false)
    }
  })
  it('no reintenta errores desconocidos', () => {
    expect(shouldRetry(0, new Error('bug'))).toBe(false)
  })
})

describe('retryDelay', () => {
  it('crece y tiene tope de 4 segundos', () => {
    expect([0, 1, 2, 3, 6].map(retryDelay)).toEqual([1000, 2000, 4000, 4000, 4000])
  })
})

describe('createQueryClient', () => {
  it('usa la política de reintentos y reutiliza los datos 30 segundos', () => {
    const q = createQueryClient().getDefaultOptions().queries!
    expect(q.retry).toBe(shouldRetry)
    expect(q.staleTime).toBe(30_000)
  })
})
