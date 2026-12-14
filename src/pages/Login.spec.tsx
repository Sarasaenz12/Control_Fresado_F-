import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, type AuthDeps } from '../auth/AuthProvider'
import { ApiError } from '../services/api/errors'
import { Login } from './Login'

const camila = { id: 'u1', email: 'camila@ejemplo.test', name: 'Camila', role: 'ADMIN' as const }

function mount(login = vi.fn(async () => camila)) {
  const deps: AuthDeps = {
    service: { restore: async () => null, login, logout: async () => undefined },
    onSessionExpired: () => () => undefined,
  }
  render(
    <AuthProvider deps={deps}>
      <Login />
    </AuthProvider>,
  )
  return { login, user: userEvent.setup() }
}

describe('Login', () => {
  it('no muestra credenciales de demostración ni simula recuperación de contraseña', async () => {
    mount()
    expect(await screen.findByText('Iniciar sesión')).toBeInTheDocument()
    expect(screen.queryByText(/demostraci[oó]n/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Completar autom/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Camila/)).toBeInTheDocument() // «Pide a Camila que restablezca…»
  })

  it('valida los campos antes de llamar al servidor', async () => {
    const { login, user } = mount()
    await user.click(await screen.findByRole('button', { name: 'Ingresar' }))
    expect(screen.getByText('Escribe tu correo electrónico.')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('nombre@vantia.lab'), 'no-es-correo')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(screen.getByText('El formato del correo no es válido.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('con datos válidos inicia sesión', async () => {
    const { login, user } = mount()
    await user.type(await screen.findByLabelText('Correo electrónico'), 'camila@ejemplo.test')
    await user.type(screen.getByLabelText('Contraseña'), 'una-clave-larga')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(login).toHaveBeenCalledWith('camila@ejemplo.test', 'una-clave-larga')
  })

  it('si el servidor rechaza muestra el mensaje genérico, sin revelar si el correo existe', async () => {
    const login = vi.fn(async () => Promise.reject(new ApiError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.')))
    const { user } = mount(login as never)
    await user.type(await screen.findByLabelText('Correo electrónico'), 'alguien@ejemplo.test')
    await user.type(screen.getByLabelText('Contraseña'), 'mala')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument()
    expect(screen.queryByText(/no existe/i)).not.toBeInTheDocument()
  })

  it('un error inesperado no rompe la pantalla y da un mensaje claro', async () => {
    const { user } = mount(vi.fn(async () => Promise.reject(new Error('boom'))) as never)
    await user.type(await screen.findByLabelText('Correo electrónico'), 'a@b.test')
    await user.type(screen.getByLabelText('Contraseña'), 'x')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('No se pudo iniciar sesión. Intenta de nuevo.')).toBeInTheDocument()
  })
})
