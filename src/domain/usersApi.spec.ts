import { describe, expect, it } from 'vitest'
import { ROLE_LABEL, emptyUserDraft, isSelf, newUserBody, passwordErrors, sortUsers, userEditBody } from './usersApi'

const draft = { ...emptyUserDraft(), name: ' Edgar ', email: ' Edgar@Lab.test ', password: 'clave-larga-1', confirm: 'clave-larga-1' }

describe('newUserBody', () => {
  it('arma el usuario con nombre y correo recortados; por defecto es del laboratorio', () => {
    expect(newUserBody(draft)).toEqual({ ok: true, body: { name: 'Edgar', email: 'Edgar@Lab.test', role: 'TECHNICIAN', password: 'clave-larga-1' } })
  })

  it('valida cada campo como el servidor', () => {
    expect(newUserBody({ ...emptyUserDraft(), email: 'no-es-correo' })).toEqual({
      ok: false,
      errors: { name: 'Escribe el nombre.', email: 'Escribe un correo válido.', password: 'Entre 10 y 72 caracteres.' },
    })
  })

  it('la confirmación debe coincidir', () => {
    expect(newUserBody({ ...draft, confirm: 'otra' })).toEqual({ ok: false, errors: { confirm: 'Las contraseñas no coinciden.' } })
  })
})

describe('passwordErrors', () => {
  it('exige de 10 a 72 caracteres y que la confirmación coincida', () => {
    expect(passwordErrors('corta', 'corta')).toEqual({ password: 'Entre 10 y 72 caracteres.' })
    expect(passwordErrors('x'.repeat(73), 'x'.repeat(73))).toEqual({ password: 'Entre 10 y 72 caracteres.' })
    expect(passwordErrors('clave-larga-1', 'clave-larga-2')).toEqual({ confirm: 'Las contraseñas no coinciden.' })
    expect(passwordErrors('clave-larga-1', 'clave-larga-1')).toEqual({})
  })
})

describe('userEditBody', () => {
  it('edita nombre y rol; el nombre es obligatorio', () => {
    expect(userEditBody({ name: ' Camila ', role: 'ADMIN' })).toEqual({ ok: true, body: { name: 'Camila', role: 'ADMIN' } })
    expect(userEditBody({ name: '', role: 'ADMIN' })).toEqual({ ok: false, errors: { name: 'Escribe el nombre.' } })
  })
})

describe('lista', () => {
  it('activos primero y luego por nombre', () => {
    const u = (name: string, active: boolean) => ({ id: name, name, email: '', role: 'TECHNICIAN' as const, active })
    expect(sortUsers([u('Zoe', true), u('Ana', false), u('Bea', true)]).map((x) => x.name)).toEqual(['Bea', 'Zoe', 'Ana'])
  })

  it('reconoce a la persona con la sesión abierta y nombra los roles', () => {
    expect(isSelf({ id: 'u1' }, { id: 'u1' })).toBe(true)
    expect(isSelf({ id: 'u1' }, null)).toBe(false)
    expect(ROLE_LABEL.TECHNICIAN).toBe('Laboratorio')
  })
})
