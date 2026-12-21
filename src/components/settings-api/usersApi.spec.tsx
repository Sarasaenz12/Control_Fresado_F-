import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { UsersFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))
vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Camila', email: 'camila@lab.test', role: 'ADMIN' } }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Servidor simulado de usuarios en memoria; guarda cada escritura. */
function server() {
  const users = [
    { id: 'u1', name: 'Camila', email: 'camila@lab.test', role: 'ADMIN', active: true },
    { id: 'u2', name: 'Edgar', email: 'edgar@lab.test', role: 'TECHNICIAN', active: true },
    { id: 'u3', name: 'Antigua', email: 'antigua@lab.test', role: 'TECHNICIAN', active: false },
  ]
  const writes: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'GET') return json(200, users)
      const body = await req.json()
      writes.push({ method: req.method, path, body })
      const id = path.split('/')[3]
      if (req.method === 'POST') {
        if (users.some((u) => u.email === body.email)) return json(409, { status: 409, code: 'EMAIL_TAKEN', message: 'Ya existe un usuario con ese correo.' })
        const { password: _, ...rest } = body
        users.push({ id: 'u' + (users.length + 1), active: true, ...rest })
        return json(201, users.at(-1))
      }
      if (req.method === 'PUT') return new Response(null, { status: 204 })
      Object.assign(
        users.find((u) => u.id === id)!,
        body,
      )
      return json(200, {})
    }),
  )
  return writes
}

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

const row = (name: string) => screen.getByText(name).closest('[data-row]') as HTMLElement

describe('UsersFromApi', () => {
  it('lista los usuarios con su rol; los desactivados al final; la sesión propia no se desactiva', async () => {
    server()
    renderWithQueries(<UsersFromApi />)
    expect(await screen.findByText('Edgar')).toBeInTheDocument()
    expect(within(row('Edgar')).getByText('Laboratorio')).toBeInTheDocument()
    expect(within(row('Antigua')).getByText('Desactivado')).toBeInTheDocument()
    expect(screen.getAllByText(/@lab.test/).map((e) => e.textContent)).toEqual(['camila@lab.test', 'edgar@lab.test', 'antigua@lab.test'])
    expect(within(row('Camila')).getByText('Tú')).toBeInTheDocument()
    expect(within(row('Camila')).queryByRole('switch')).not.toBeInTheDocument()
  })

  it('crea un usuario, valida los campos y muestra el correo repetido', async () => {
    const writes = server()
    const { user } = renderWithQueries(<UsersFromApi />)
    await screen.findByText('Edgar')
    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Escribe el nombre.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nombre'), 'Laura')
    await user.type(screen.getByLabelText('Correo'), 'edgar@lab.test')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-1')
    await user.type(screen.getByLabelText('Repetir contraseña'), 'clave-larga-1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ya existe un usuario con ese correo.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Correo'))
    await user.type(screen.getByLabelText('Correo'), 'laura@lab.test')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Laura')).toBeInTheDocument()
    expect(writes.at(-1)).toEqual({
      method: 'POST',
      path: '/api/users',
      body: { name: 'Laura', email: 'laura@lab.test', role: 'TECHNICIAN', password: 'clave-larga-1' },
    })
  })

  it('edita el nombre y el rol, y desactiva', async () => {
    const writes = server()
    const { user } = renderWithQueries(<UsersFromApi />)
    await screen.findByText('Edgar')
    await user.click(within(row('Edgar')).getByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Edgar R.')
    await user.selectOptions(screen.getByLabelText('Rol'), 'ADMIN')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Edgar R.')).toBeInTheDocument()
    expect(writes.at(-1)).toEqual({ method: 'PATCH', path: '/api/users/u2', body: { name: 'Edgar R.', role: 'ADMIN' } })
    await user.click(within(row('Edgar R.')).getByRole('switch'))
    await vi.waitFor(() => expect(writes.at(-1)).toEqual({ method: 'PATCH', path: '/api/users/u2', body: { active: false } }))
  })

  it('la propia cuenta edita su nombre pero no su rol', async () => {
    server()
    const { user } = renderWithQueries(<UsersFromApi />)
    await screen.findByText('Edgar')
    await user.click(within(row('Camila')).getByRole('button', { name: 'Editar' }))
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument()
    expect(screen.queryByLabelText('Rol')).not.toBeInTheDocument()
  })

  it('define una contraseña nueva', async () => {
    const writes = server()
    const { user } = renderWithQueries(<UsersFromApi />)
    await screen.findByText('Edgar')
    await user.click(within(row('Edgar')).getByRole('button', { name: 'Cambiar contraseña' }))
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-1')
    await user.type(screen.getByLabelText('Repetir contraseña'), 'otra-clave-22')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Repetir contraseña'))
    await user.type(screen.getByLabelText('Repetir contraseña'), 'clave-larga-1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes.at(-1)).toEqual({ method: 'PUT', path: '/api/users/u2/password', body: { password: 'clave-larga-1' } }))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Contraseña actualizada' }))
  })
})
