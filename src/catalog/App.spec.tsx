// Las pantallas de la cuenta de punta a punta, contra un servidor simulado.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { createApi } from '../services/api/client'
import { App } from './App'
import type { ClientProfile } from './domain/account'
import type { CatalogProduct } from './domain/products'
import { createAccountService } from './services/accountService'
import { createProductsService } from './services/productsService'
import { SessionProvider } from './session/SessionProvider'

const doctor: ClientProfile = {
  email: 'doctora@prueba.test',
  emailVerified: false,
  name: 'Dra. Prueba',
  type: 'DOCTOR',
  rethus: '1234567',
  address: null,
  phone: '3000000000',
}
const PASSWORD = 'clave-de-prueba'
const sheet = { material: null, aestheticLevel: null, hasPhoto: false, description: 'Descripción de prueba', note: null, facts: [] }
const crown: CatalogProduct = {
  ...sheet,
  id: 'p1',
  category: 'CROWN',
  name: 'Corona Estética',
  aestheticLevel: 4,
  hasPhoto: true,
  facts: ['Material: zirconia'],
  note: 'Nota de prueba',
}
const model: CatalogProduct = { ...sheet, id: 'p2', category: 'SERVICE', name: 'Modelo impreso' }
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const fail = (status: number, code: string, message: string) => json(status, { status, code, message })

let profile: ClientProfile | null
let offline: boolean
let productsFail: boolean
let sent: { path: string; body: Record<string, unknown> | null }[]
let expire: () => void

beforeEach(() => {
  profile = null
  offline = false
  productsFail = false
  sent = []
  window.location.hash = ''
})

async function server(input: RequestInfo | URL, init?: RequestInit) {
  if (offline) throw new TypeError('network')
  const req = input instanceof Request ? input : new Request(input, init)
  const path = new URL(req.url).pathname.replace('/api/portal/', '')
  const text = await req.text()
  const body = text ? JSON.parse(text) : null
  sent.push({ path: `${req.method} ${path}`, body })
  const session = () => json(200, { client: profile, accessToken: 'token' })
  switch (`${req.method} ${path}`) {
    case 'POST auth/refresh':
      return profile ? session() : fail(401, 'UNAUTHENTICATED', 'x')
    case 'POST auth/login':
      if (body.password !== PASSWORD) return fail(401, 'INVALID_CREDENTIALS', 'x')
      profile = doctor
      return session()
    case 'POST auth/register':
      if (body.email === 'repetido@prueba.test') return fail(409, 'ACCOUNT_EXISTS', 'Ya hay una cuenta con ese correo. Inicia sesión.')
      profile = { ...doctor, name: body.name, type: body.type, rethus: body.rethus }
      return session()
    case 'PATCH me':
      profile = { ...profile!, ...body }
      return json(200, profile)
    case 'GET products':
      return productsFail ? fail(500, 'INTERNAL', 'x') : json(200, [crown, model])
    case 'GET me/products':
      return json(200, [
        { ...crown, price: 255000, quoteOnly: false },
        { ...model, price: null, quoteOnly: true },
      ])
    case 'GET me':
      return json(200, profile)
    case 'POST me/confirm-email':
      if (body.token !== 'bueno') return fail(422, 'EMAIL_LINK_INVALID', 'El enlace venció o ya se usó. Pide otro.')
      profile = { ...profile!, emailVerified: true }
      return json(204)
    case 'POST auth/reset-password':
      return body.token === 'bueno' ? json(204) : fail(422, 'EMAIL_LINK_INVALID', 'El enlace venció o ya se usó. Pide otro.')
    default:
      return json(204)
  }
}

function open(hash = '') {
  window.location.hash = hash
  const api = createApi({ baseUrl: 'http://api.test', sessionPath: '/api/portal/auth', fetch: server as typeof fetch })
  const deps = {
    service: createAccountService(api),
    onSessionExpired: (cb: () => void) => {
      expire = cb
      return () => undefined
    },
  }
  const view = render(
    <SessionProvider deps={deps}>
      <App products={createProductsService(api, 'http://api.test')} />
    </SessionProvider>,
  )
  return { user: userEvent.setup(), ...view }
}
const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name })
const paths = () => sent.map((s) => s.path)

describe('crear la cuenta', () => {
  it('un odontólogo no puede crearla sin su ReTHUS; con él entra de una vez', async () => {
    const { user } = open('#/crear-cuenta')
    await user.click(await screen.findByRole('button', { name: 'Sí' }))
    await user.type(screen.getByLabelText('Nombre completo'), 'Dra. Nueva')
    await user.type(screen.getByLabelText('Celular'), '300 000 0000')
    await user.type(screen.getByLabelText('Dirección'), 'Calle 1 # 2-3')
    await user.type(screen.getByLabelText('Correo'), 'repetido@prueba.test')
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.click(screen.getByRole('checkbox'))
    const create = screen.getByRole('button', { name: 'Crear mi cuenta' })
    await user.click(create)
    expect(screen.getByLabelText('Número de ReTHUS')).toBeInvalid()
    expect(paths()).not.toContain('POST auth/register')

    await user.type(screen.getByLabelText('Número de ReTHUS'), '12-345-67')
    await user.click(create)
    expect(await screen.findByText(/Ya hay una cuenta con ese correo/)).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Correo'))
    await user.type(screen.getByLabelText('Correo'), 'nueva@prueba.test')
    await user.click(create)
    expect(await screen.findByText('Estos son tus precios.')).toBeInTheDocument()
    expect(sent.find((s) => s.path === 'POST auth/register' && s.body!.email === 'nueva@prueba.test')!.body).toMatchObject({
      type: 'DOCTOR',
      rethus: '1234567',
      acceptsDataPolicy: true,
    })
  })

  it('a quien no es odontólogo no se le pide el ReTHUS, y puede volver a la pregunta', async () => {
    const { user } = open('#/crear-cuenta')
    await user.click(await screen.findByRole('button', { name: 'No' }))
    expect(screen.queryByLabelText('Número de ReTHUS')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crear mi cuenta' }))
    expect(screen.getByText(/debes aceptar la política/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '← Volver' }))
    expect(screen.getByText('¿Eres odontólogo?')).toBeInTheDocument()
  })
})

describe('la sesión', () => {
  it('entra, avisa una clave equivocada y sale', async () => {
    const { user } = open('#/cuenta')
    await user.type(await screen.findByLabelText('Correo'), doctor.email)
    await user.type(screen.getByLabelText('Contraseña'), 'otra')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text')
    await user.clear(screen.getByLabelText('Contraseña'))
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await title('Hola, Dra. Prueba')
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    await title('Entra a tu cuenta')
    expect(paths()).toContain('POST auth/logout')
  })

  it('al volver sigue abierta; sin internet no le pide entrar otra vez', async () => {
    profile = doctor
    offline = true
    const { user } = open('#/cuenta')
    await title('Sin conexión')
    offline = false
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    await title('Hola, Dra. Prueba')
    act(() => expire())
    await title('Entra a tu cuenta')
  })
})

describe('el perfil', () => {
  it('cambia sus datos de contacto, y el tipo y el ReTHUS solo se leen', async () => {
    profile = doctor
    const { user } = open('#/cuenta')
    const phone = await screen.findByLabelText('Celular')
    expect(screen.getByText('1234567')).toBeInTheDocument()
    expect(screen.queryByLabelText(/ReTHUS/)).not.toBeInTheDocument()
    await user.clear(phone)
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(phone).toBeInvalid()
    await user.type(phone, '3011111111')
    await user.type(screen.getByLabelText('Dirección'), 'Calle 1 # 2-3')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Datos guardados.')).toBeInTheDocument()
    expect(sent.at(-1)).toEqual({ path: 'PATCH me', body: { name: 'Dra. Prueba', phone: '3011111111', address: 'Calle 1 # 2-3' } })
  })

  it('puede pedir otra vez el correo de confirmación', async () => {
    profile = doctor
    const { user } = open('#/cuenta')
    await user.click(await screen.findByRole('button', { name: 'Enviar otra vez' }))
    expect(await screen.findByText(/Te enviamos otro correo/)).toBeInTheDocument()
    expect(paths()).toContain('POST me/email-confirmation')
  })
})

describe('los productos', () => {
  const cards = () => screen.getAllByRole('listitem').map((li) => within(li).getByRole('heading').textContent)

  it('quien no ha entrado los ve sin precio, los busca y los filtra', async () => {
    const { user, container } = open()
    await title('Nuestros productos y servicios')
    expect(cards()).toEqual(['Corona Estética', 'Modelo impreso'])
    expect(container.textContent).not.toMatch(/\$|A cotizar/)
    expect(paths()).not.toContain('GET me/products')
    expect(container.querySelector('img[src="http://api.test/api/portal/products/p1/photo"]')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Servicios 1' }))
    expect(cards()).toEqual(['Modelo impreso'])
    await user.type(screen.getByRole('searchbox'), 'corona')
    expect(screen.getByText('Ningún producto coincide con tu búsqueda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Todos 2' }))
    expect(cards()).toEqual(['Corona Estética'])
  })

  it('al volver de la ficha la lista sigue filtrada y donde iba', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { user } = open()
    await user.type(await screen.findByRole('searchbox'), 'estetica')
    vi.stubGlobal('scrollY', 900)
    await user.click(screen.getByRole('link', { name: /Corona Estética/ }))
    await title('Corona Estética')
    expect(screen.getByText('Descripción de prueba')).toBeInTheDocument()
    expect(screen.getByText('Nota de prueba')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: '← Todos los productos' }))
    expect(await screen.findByRole('searchbox')).toHaveValue('estetica')
    expect(scrollTo).toHaveBeenLastCalledWith(0, 900)
    vi.unstubAllGlobals()
  })

  it('para ver el precio entra, y vuelve al producto que estaba mirando', async () => {
    const { user } = open('#/producto/p1')
    await user.click(await screen.findByRole('link', { name: 'Entrar para ver el precio' }))
    await user.click(await screen.findByRole('link', { name: 'Crear una cuenta' }))
    await user.click(await screen.findByRole('link', { name: 'Ya tengo cuenta' }))
    await user.type(await screen.findByLabelText('Correo'), doctor.email)
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await title('Corona Estética')
    expect(await screen.findByText('$255.000')).toBeInTheDocument()
  })

  it('quien entró ve sus precios; si la sesión se cierra, dejan de verse', async () => {
    profile = doctor
    open()
    expect(await screen.findByText('$255.000')).toBeInTheDocument()
    expect(screen.getByText('A cotizar')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mi cuenta' })).toBeInTheDocument()
    act(() => expire())
    expect(await screen.findByRole('link', { name: 'Crear mi cuenta' })).toBeInTheDocument()
    expect(screen.queryByText('$255.000')).not.toBeInTheDocument()
  })

  it('avisa si no cargan o si el producto ya no está', async () => {
    productsFail = true
    const { user } = open('#/producto/viejo')
    await screen.findByRole('alert')
    productsFail = false
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    await title('Este producto no está en tu catálogo')
  })
})

describe('los enlaces de los correos', () => {
  it('confirmar pide entrar primero y luego confirma, una sola vez', async () => {
    const { user } = open('#/confirmar/bueno')
    expect(await screen.findByText('Entra a tu cuenta para confirmar tu correo.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Correo'), doctor.email)
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await title('Correo confirmado')
    expect(paths().filter((p) => p === 'POST me/confirm-email')).toHaveLength(1)
  })

  it('un enlace vencido ofrece pedir otro', async () => {
    profile = doctor
    open('#/confirmar/viejo')
    expect(await screen.findByText(/El enlace venció/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar otra vez' })).toBeInTheDocument()
  })

  it('pide el enlace para cambiar la contraseña sin decir si la cuenta existe', async () => {
    const { user } = open('#/olvide-mi-clave')
    await user.type(screen.getByLabelText('Correo'), ' Alguien@Prueba.test')
    await user.click(screen.getByRole('button', { name: 'Enviar enlace' }))
    expect(await screen.findByText(/Si ese correo tiene una cuenta/)).toBeInTheDocument()
    expect(sent.at(-1)!.body).toEqual({ email: 'alguien@prueba.test' })
  })

  it('cambia la contraseña con el enlace y vuelve a entrar', async () => {
    profile = doctor
    const { user } = open('#/nueva-clave/viejo')
    const field = await screen.findByLabelText('Contraseña nueva')
    await user.type(field, 'corta')
    await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    expect(field).toBeInvalid()
    await user.type(field, '-pero-ya-no')
    await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    expect(await screen.findByRole('link', { name: 'Pedir otro enlace' })).toBeInTheDocument()
    act(() => {
      window.location.hash = '#/nueva-clave/bueno'
    })
    await waitFor(() => expect(screen.getByLabelText('Contraseña nueva')).toHaveValue(''))
    await user.type(screen.getByLabelText('Contraseña nueva'), 'corta-pero-ya-no')
    await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    await title('Contraseña cambiada')
    await user.click(screen.getByRole('link', { name: 'Entrar' }))
    await title('Entra a tu cuenta')
  })
})

it('las páginas no tienen errores graves de accesibilidad', async () => {
  const { container, user } = open('#/crear-cuenta')
  const serious = async () =>
    (await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })).violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
  await user.click(await screen.findByRole('button', { name: 'Sí' }))
  await user.click(screen.getByRole('button', { name: 'Crear mi cuenta' }))
  expect(await serious()).toEqual([])
  act(() => {
    window.location.hash = '#/datos'
  })
  await title('Datos y cookies')
  expect(await serious()).toEqual([])
  for (const page of ['#/', '#/producto/p1']) {
    act(() => {
      window.location.hash = page
    })
    await screen.findByText('Coronas', { selector: '.eyebrow' })
    expect(await serious()).toEqual([])
  }
})
