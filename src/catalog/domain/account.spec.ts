import { describe, expect, it } from 'vitest'
import { newRegistration, onlyDigits, passwordError, profileBody, profileErrors, registrationBody, registrationErrors, toProfileDraft } from './account'

const complete = {
  ...newRegistration('DOCTOR'),
  rethus: '1234567',
  name: ' Dra. Prueba ',
  email: ' Doctora@Prueba.test ',
  phone: '300 000 0000',
  address: ' Calle 1 # 2-3 ',
  password: 'clave-de-prueba',
  acceptsDataPolicy: true,
}

describe('registro', () => {
  it('pide todos los datos', () => {
    expect(Object.keys(registrationErrors(newRegistration('DOCTOR'))).sort()).toEqual([
      'acceptsDataPolicy',
      'address',
      'email',
      'name',
      'password',
      'phone',
      'rethus',
    ])
    expect(registrationErrors(complete)).toEqual({})
  })

  it('un doctor no sigue sin un ReTHUS completo; al técnico no se le pide ni se le envía', () => {
    expect(registrationErrors({ ...complete, rethus: '123456' }).rethus).toMatch('al menos 7')
    const technician = { ...complete, type: 'DENTAL_TECHNICIAN' as const, rethus: '' }
    expect(registrationErrors(technician)).toEqual({})
    expect(registrationBody({ ...technician, rethus: '1234567' }).rethus).toBeNull()
  })

  it('envía los datos limpios', () => {
    expect(registrationBody(complete)).toEqual({
      type: 'DOCTOR',
      rethus: '1234567',
      name: 'Dra. Prueba',
      email: 'doctora@prueba.test',
      phone: '300 000 0000',
      address: 'Calle 1 # 2-3',
      password: 'clave-de-prueba',
      acceptsDataPolicy: true,
    })
  })
})

it('la contraseña va de 10 a 72 caracteres', () => {
  expect(passwordError('123456789')).toBeDefined()
  expect(passwordError('1234567890')).toBeUndefined()
  expect(passwordError('x'.repeat(73))).toBeDefined()
})

it('el perfil no queda sin celular ni dirección', () => {
  const draft = toProfileDraft({ email: 'a@b.test', emailVerified: true, name: 'Ana', type: 'DOCTOR', rethus: null, address: null, phone: null })
  expect(profileErrors(draft)).toEqual({ address: 'Escribe tu dirección.', phone: 'Escribe tu celular.' })
  expect(profileBody({ ...draft, phone: ' 300 ', address: ' Calle 1 ' })).toEqual({ name: 'Ana', phone: '300', address: 'Calle 1' })
  expect(onlyDigits('12-3 a')).toBe('123')
})
