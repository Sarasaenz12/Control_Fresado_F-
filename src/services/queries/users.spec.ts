import { afterEach, describe, expect, it, vi } from 'vitest'
import { createUser, fetchUsers, setUserPassword, updateUser, userKeys, userNames } from './users'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const last = (m: ReturnType<typeof vi.fn>) => (m.mock.calls.at(-1) as unknown as [Request])[0]
const stub = (status = 200) => {
  const fetchMock = vi.fn(async () => (status === 204 ? new Response(null, { status }) : json(status, [])))
  vi.stubGlobal('fetch', fetchMock)
  return () => last(fetchMock)
}

afterEach(() => vi.unstubAllGlobals())

describe('usuarios', () => {
  it('lista los usuarios', async () => {
    const req = stub()
    await fetchUsers()
    expect(new URL(req().url).pathname).toBe('/api/users')
    expect(userKeys.all).toEqual(['users'])
  })

  it('crea con POST y edita con PATCH', async () => {
    const req = stub()
    const body = { email: 'edgar@lab.test', name: 'Edgar', role: 'TECHNICIAN' as const, password: 'una-clave-larga' }
    await createUser(body)
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['POST', '/api/users', body])
    await updateUser({ id: 'u1', active: false })
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['PATCH', '/api/users/u1', { active: false }])
  })

  it('define una contraseña nueva con PUT (el servidor responde sin cuerpo)', async () => {
    const req = stub(204)
    await expect(setUserPassword({ id: 'u1', password: 'una-clave-larga' })).resolves.toBeUndefined()
    expect([req().method, new URL(req().url).pathname, await req().json()]).toEqual(['PUT', '/api/users/u1/password', { password: 'una-clave-larga' }])
  })
})

describe('userNames', () => {
  it('da el nombre de cada usuario por su id (sin datos, vacío)', () => {
    const edgar = { id: 'u2', email: 'edgar@lab.test', name: 'Edgar', role: 'TECHNICIAN' as const, active: true }
    expect(userNames([edgar])).toEqual({ u2: 'Edgar' })
    expect(userNames(undefined)).toEqual({})
  })
})
