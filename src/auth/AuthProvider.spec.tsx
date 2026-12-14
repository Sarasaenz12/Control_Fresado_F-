import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth, type AuthDeps } from './AuthProvider'
import type { SessionUser } from '../services/auth/authService'

const camila: SessionUser = { id: 'u1', email: 'camila@ejemplo.test', name: 'Camila', role: 'ADMIN' }

function deps(over: Partial<AuthDeps['service']> = {}) {
  let expire: () => void = () => undefined
  const service = {
    restore: vi.fn(async () => null as SessionUser | null),
    login: vi.fn(async () => camila),
    logout: vi.fn(async () => undefined),
    ...over,
  }
  const d: AuthDeps = {
    service,
    onSessionExpired: (cb) => {
      expire = cb
      return () => undefined
    },
  }
  return { d, service, expire: () => expire() }
}

function Probe() {
  const { status, user, login, logout } = useAuth()
  return (
    <div>
      <p>estado: {status}</p>
      <p>persona: {user?.name ?? 'nadie'}</p>
      <button onClick={() => void login('a@b.test', 'x')}>entrar</button>
      <button onClick={() => void logout()}>salir</button>
    </div>
  )
}

const mount = (d: AuthDeps) =>
  render(
    <AuthProvider deps={d}>
      <Probe />
    </AuthProvider>,
  )

describe('AuthProvider', () => {
  it('al abrir intenta recuperar la sesión y mientras tanto está cargando', async () => {
    const { d } = deps({ restore: vi.fn(async () => camila) })
    mount(d)
    expect(screen.getByText('estado: loading')).toBeInTheDocument()
    expect(await screen.findByText('estado: authenticated')).toBeInTheDocument()
    expect(screen.getByText('persona: Camila')).toBeInTheDocument()
  })

  it('sin sesión recuperable queda anónimo', async () => {
    mount(deps().d)
    expect(await screen.findByText('estado: anonymous')).toBeInTheDocument()
  })

  it('iniciar sesión deja autenticada a la persona', async () => {
    const { d, service } = deps()
    mount(d)
    await screen.findByText('estado: anonymous')
    await userEvent.click(screen.getByText('entrar'))
    expect(await screen.findByText('persona: Camila')).toBeInTheDocument()
    expect(service.login).toHaveBeenCalledWith('a@b.test', 'x')
  })

  it('un login fallido no cambia el estado y deja el error a quien llamó', async () => {
    const { d } = deps({ login: vi.fn(async () => Promise.reject(new Error('Correo o contraseña incorrectos.'))) })
    function Caller() {
      const { login, status } = useAuth()
      const [msg, setMsg] = useState('')
      return (
        <div>
          <p>estado: {status}</p>
          <button onClick={() => login('a@b.test', 'x').catch((e: Error) => setMsg(e.message))}>entrar</button>
          <p>{msg}</p>
        </div>
      )
    }
    render(
      <AuthProvider deps={d}>
        <Caller />
      </AuthProvider>,
    )
    await screen.findByText('estado: anonymous')
    await userEvent.click(screen.getByText('entrar'))
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument()
    expect(screen.getByText('estado: anonymous')).toBeInTheDocument()
  })

  it('cerrar sesión la revoca y deja a la persona anónima', async () => {
    const { d, service } = deps({ restore: vi.fn(async () => camila) })
    mount(d)
    await screen.findByText('estado: authenticated')
    await userEvent.click(screen.getByText('salir'))
    expect(await screen.findByText('estado: anonymous')).toBeInTheDocument()
    expect(service.logout).toHaveBeenCalledTimes(1)
  })

  it('si la sesión expira pasa a anónimo y conserva la ruta (para volver tras iniciar)', async () => {
    window.location.hash = '#/inventario?tab=facturas'
    const { d, expire } = deps({ restore: vi.fn(async () => camila) })
    mount(d)
    await screen.findByText('estado: authenticated')
    act(() => expire())
    expect(await screen.findByText('estado: anonymous')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/inventario?tab=facturas')
  })

  it('useAuth fuera del proveedor avisa del error de uso', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Probe />)).toThrow(/AuthProvider/)
    spy.mockRestore()
  })
})
