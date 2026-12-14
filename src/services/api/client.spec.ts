import { describe, expect, it, vi } from 'vitest'
import { createApi } from './client'
import { ApiError } from './errors'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const BASE = 'https://api.test'

function setup(handler: (req: Request) => Response | Promise<Response>) {
  const calls: Request[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init)
    calls.push(req.clone())
    return handler(req)
  })
  const onSessionExpired = vi.fn()
  const api = createApi({ baseUrl: BASE, fetch: fetchMock as unknown as typeof fetch, onSessionExpired })
  return { api, calls, onSessionExpired }
}

describe('createApi', () => {
  it('manda el token de acceso en la cabecera y las cookies con la petición', async () => {
    const { api, calls } = setup(() => json(200, []))
    api.setAccessToken('tok-1')
    await api.client.GET('/api/users')
    expect(calls[0].headers.get('authorization')).toBe('Bearer tok-1')
    expect(calls[0].url).toBe(`${BASE}/api/users`)
    expect(calls[0].credentials).toBe('include')
  })

  it('sin token no manda Authorization', async () => {
    const { api, calls } = setup(() => json(200, []))
    await api.client.GET('/api/users')
    expect(calls[0].headers.has('authorization')).toBe(false)
  })

  it('ante un 401 renueva la sesión y repite la petición una vez', async () => {
    const { api, calls, onSessionExpired } = setup((req) => {
      const { pathname } = new URL(req.url)
      if (pathname === '/api/auth/refresh') return json(200, { accessToken: 'tok-2' })
      return req.headers.get('authorization') === 'Bearer tok-2' ? json(200, [{ id: 'u1' }]) : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
    })
    api.setAccessToken('vencido')
    const { data } = await api.client.GET('/api/users')
    expect(data).toEqual([{ id: 'u1' }])
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(['/api/users', '/api/auth/refresh', '/api/users'])
    expect(onSessionExpired).not.toHaveBeenCalled()
  })

  it('repite también las peticiones con cuerpo', async () => {
    const { api, calls } = setup(async (req) => {
      const { pathname } = new URL(req.url)
      if (pathname === '/api/auth/refresh') return json(200, { accessToken: 'tok-2' })
      if (req.headers.get('authorization') !== 'Bearer tok-2') return json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
      return json(200, await req.json())
    })
    api.setAccessToken('vencido')
    const { data } = await api.client.POST('/api/users', { body: { email: 'a@test.lab', name: 'A', role: 'TECHNICIAN', password: 'x'.repeat(12) } })
    expect(data).toMatchObject({ email: 'a@test.lab' })
    expect(await calls[2].json()).toMatchObject({ email: 'a@test.lab' })
  })

  it('varios 401 a la vez comparten una sola renovación', async () => {
    let refreshes = 0
    const { api } = setup((req) => {
      const { pathname } = new URL(req.url)
      if (pathname === '/api/auth/refresh') {
        refreshes++
        return json(200, { accessToken: 'tok-2' })
      }
      return req.headers.get('authorization') === 'Bearer tok-2' ? json(200, []) : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
    })
    api.setAccessToken('vencido')
    await Promise.all([api.client.GET('/api/users'), api.client.GET('/api/users'), api.client.GET('/api/users')])
    expect(refreshes).toBe(1)
  })

  it('si no se puede renovar avisa que la sesión venció y deja pasar el 401', async () => {
    const { api, onSessionExpired } = setup((req) =>
      new URL(req.url).pathname === '/api/auth/refresh'
        ? json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
        : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' }),
    )
    api.setAccessToken('vencido')
    const res = await api.client.GET('/api/users')
    expect(res.response.status).toBe(401)
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(api.hasAccessToken()).toBe(false)
  })

  it('un 401 de /auth/login no intenta renovar (son credenciales incorrectas)', async () => {
    const { api, calls, onSessionExpired } = setup(() => json(401, { status: 401, code: 'INVALID_CREDENTIALS', message: 'x' }))
    await api.client.POST('/api/auth/login', { body: { email: 'a@test.lab', password: 'mala' } })
    expect(calls).toHaveLength(1)
    expect(onSessionExpired).not.toHaveBeenCalled()
  })
})

describe('unwrap', () => {
  it('devuelve los datos', async () => {
    const { api } = setup(() => json(200, [{ id: 'u1' }]))
    await expect(api.unwrap(api.client.GET('/api/users') as never)).resolves.toEqual([{ id: 'u1' }])
  })

  it('traduce el error del backend a un ApiError en español', async () => {
    const { api } = setup(() => json(409, { status: 409, code: 'EMAIL_TAKEN', message: 'Ya existe un usuario con ese correo.' }))
    const err = await api
      .unwrap(api.client.POST('/api/users', { body: { email: 'a@test.lab', name: 'A', role: 'TECHNICIAN', password: 'x'.repeat(12) } }) as never)
      .catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'EMAIL_TAKEN', message: 'Ya existe un usuario con ese correo.' })
  })

  it('un fallo de red es un ApiError con mensaje de conexión', async () => {
    const { api } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    const err = await api.unwrap(api.client.GET('/api/users') as never).catch((e: unknown) => e)
    expect(err).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
