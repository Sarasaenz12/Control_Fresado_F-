import { describe, expect, it } from 'vitest'
import { clientBody, clientErrors, clientSummary, filterClients, toClientDraft, type ClientApi } from './clientsApi'

const client = (over: Partial<ClientApi> = {}): ClientApi => ({
  id: 'c1',
  code: 'CD001',
  name: 'Dra. Ana Pérez',
  type: 'DOCTOR',
  rethus: null,
  address: null,
  phone: null,
  email: null,
  active: true,
  ...over,
})

describe('formulario del cliente', () => {
  it('solo el nombre y el tipo son obligatorios; el correo puede quedar vacío', () => {
    expect(clientErrors(toClientDraft(null))).toEqual({ name: 'Escribe el nombre.', type: 'Elige doctor o técnico.' })
    expect(clientErrors({ ...toClientDraft(null), name: 'Ana', type: 'DOCTOR' })).toEqual({})
  })

  it('avisa un correo mal escrito', () => {
    expect(clientErrors({ ...toClientDraft(client()), email: 'ana@' })).toEqual({ email: 'Revisa el correo.' })
  })

  it('conserva el ReTHUS que el cliente escribió en el catálogo, y avisa si se corrige a medias', () => {
    const draft = toClientDraft(client({ rethus: '1234567' }))
    expect(clientBody(draft).rethus).toBe('1234567')
    expect(clientErrors({ ...draft, rethus: '123' })).toEqual({ rethus: 'El ReTHUS tiene al menos 7 dígitos.' })
  })

  it('envía lo vacío como nulo; al pasar a técnico quita el ReTHUS, que es solo de doctores', () => {
    expect(clientBody({ ...toClientDraft(client()), name: ' Ana ', type: 'DENTAL_TECHNICIAN', phone: ' 300 ' })).toEqual({
      name: 'Ana',
      type: 'DENTAL_TECHNICIAN',
      rethus: null,
      address: null,
      phone: '300',
      email: null,
    })
  })
})

describe('buscar clientes', () => {
  const list = [
    client(),
    client({ id: 'c2', name: 'Luis Gómez', type: 'DENTAL_TECHNICIAN', address: 'Calle Sol 5' }),
    client({ id: 'c3', name: 'Pérez Viejo', active: false }),
  ]
  const ids = (q: string, onlyActive?: boolean) => filterClients(list, q, onlyActive).map((c) => c.id)

  it('encuentra por nombre o dirección, sin tildes ni mayúsculas y en cualquier orden', () => {
    expect(ids('perez ana')).toEqual(['c1'])
    expect(ids('SOL')).toEqual(['c2'])
    expect(ids('')).toEqual(['c1', 'c2', 'c3'])
  })

  it('al elegir para una orden no salen los apagados', () => {
    expect(ids('perez', true)).toEqual(['c1'])
  })

  it('resume quién es para no confundir dos nombres iguales', () => {
    expect(clientSummary(client({ address: 'Calle 1 # 2-3', phone: '300' }))).toBe('Doctor · Calle 1 # 2-3 · 300')
  })
})
