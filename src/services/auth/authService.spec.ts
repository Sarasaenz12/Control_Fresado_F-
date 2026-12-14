import { describe, expect, it, vi } from 'vitest'
import { createApi } from '../api/client'
import { ApiError } from '../api/errors'
import { createAuthService } from './authService'

const user = { id: 'u1', email: 'camila@ejemplo.test', name: 'Camila', role: 'ADMIN' as const }
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const invalid = { status: 401, code: 'INVALID_CREDENTIALS', message: 'x' }

function setup(handler: (req: Request) => Response | Promise<Response>) {
  const calls: { method: string; path: string; auth: string | null }[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init)
    calls.push({ method: req.method, path: new URL(req.url).pathname, auth: req.headers.get('Authorization') })
    return handler(req)
  })
  const api = createApi({ baseUrl: 'http://api.test', fetch: fetchMock as unknown as typeof fetch })
  return { auth: createAuthService(api), api, calls }
}

describe('login', () => {
  it('devuelve la persona y guarda el token en el cliente (memoria)', async () => {
    const { auth, api } = setup(() => json(200, { user, accessToken: 'tok' }))
    await expect(auth.login('  Camila@Ejemplo.test ', 'secreta-123')).resolves.toEqual(user)
    expect(api.hasAccessToken()).toBe(true)
  })

  it('manda el correo limpio y en minúsculas', async () => {
    let body = ''
    const { auth } = setup(async (req) => {
      body = await req.text()
      return json(200, { user, accessToken: 't' })
    })
    await auth.login('  Camila@Ejemplo.test ', 'pw')
    expect(JSON.parse(body)).toEqual({ email: 'camila@ejemplo.test', password: 'pw' })
  })

  it('con credenciales malas dice lo mismo exista o no el correo', async () => {
    const { auth } = setup(() => json(401, invalid))
    const error = await auth.login('nadie@ejemplo.test', 'x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('Correo o contraseña incorrectos.')
  })

  it('al bloquearse por intentos dice cuánto esperar', async () => {
    const { auth } = setup(() => json(429, { status: 429, code: 'TOO_MANY_ATTEMPTS', message: 'x', details: { retryAfterSeconds: 90 } }))
    await expect(auth.login('a@b.test', 'x')).rejects.toThrow('90 segundos')
  })

  it('un fallo de login no deja token guardado', async () => {
    const { auth, api } = setup(() => json(401, invalid))
    await auth.login('a@b.test', 'x').catch(() => undefined)
    expect(api.hasAccessToken()).toBe(false)
  })
})

describe('restore (al recargar la página)', () => {
  it('con cookie de refresco válida recupera la sesión', async () => {
    const { auth, api, calls } = setup(() => json(200, { user, accessToken: 'nuevo' }))
    await expect(auth.restore()).resolves.toEqual(user)
    expect(api.hasAccessToken()).toBe(true)
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/auth/refresh' })
  })

  it('sin sesión devuelve null, no es un error', async () => {
    const { auth, api } = setup(() => json(401, { status: 401, code: 'UNAUTHORIZED', message: 'x' }))
    await expect(auth.restore()).resolves.toBeNull()
    expect(api.hasAccessToken()).toBe(false)
  })

  it('sin conexión devuelve null y deja entrar al login', async () => {
    const { auth } = setup(() => {
      throw new TypeError('fetch failed')
    })
    await expect(auth.restore()).resolves.toBeNull()
  })
})

describe('logout', () => {
  it('revoca la sesión en el servidor y olvida el token', async () => {
    const { auth, api, calls } = setup((req) => (req.url.endsWith('/login') ? json(200, { user, accessToken: 't' }) : json(204)))
    await auth.login('a@b.test', 'x')
    await auth.logout()
    expect(api.hasAccessToken()).toBe(false)
    expect(calls.at(-1)).toMatchObject({ method: 'POST', path: '/api/auth/logout' })
  })

  it('aunque el servidor falle, la sesión local se cierra', async () => {
    const { auth, api } = setup((req) =>
      req.url.endsWith('/login') ? json(200, { user, accessToken: 't' }) : json(500, { status: 500, code: 'X', message: 'x' }),
    )
    await auth.login('a@b.test', 'x')
    await expect(auth.logout()).resolves.toBeUndefined()
    expect(api.hasAccessToken()).toBe(false)
  })
})
