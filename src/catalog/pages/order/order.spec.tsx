// El pedido de punta a punta, contra un servidor simulado. La boca en 3D no existe aquí: quedan los números.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { createApi } from '../../../services/api/client'
import { App } from '../../App'
import { CartProvider } from '../../cart/CartProvider'
import { memoryFileBox } from '../../cart/memoryFileBox.testing'
import type { CatalogProduct } from '../../domain/products'
import { createAccountService } from '../../services/accountService'
import { createProductsService } from '../../services/productsService'
import { SessionProvider } from '../../session/SessionProvider'

vi.mock('../../components/odontogram/mouthScene', () => ({ createMouthScene: () => Promise.reject(new Error('sin 3D')) }))

const doctor = {
  email: 'doctora@prueba.test',
  emailVerified: true,
  name: 'Dra. Prueba',
  type: 'DOCTOR',
  rethus: '1234567',
  address: 'Calle 1',
  phone: '3000000000',
}
const sheet = { material: null, aestheticLevel: null, hasPhoto: false, summary: 'Frase', description: 'Descripción', note: null, facts: [] }
const product = (id: string, questions: CatalogProduct['questions'], name: string, price: number | null): CatalogProduct => ({
  ...sheet,
  id,
  category: 'CROWN',
  questions,
  name,
  price,
  quoteOnly: price === null,
})
const CATALOG = [
  { ...product('corona', 'CROWN', 'Corona Zirconio', 255000), material: 'Zirconia', note: 'Aviso de este producto' },
  { ...product('apoyo', 'SUPPORT', 'Apoyo Zirconio', 70000), material: 'Zirconia' },
  { ...product('apoyo2', 'SUPPORT', 'Apoyo PMMA', 30000), material: 'PMMA' },
  { ...product('resina', 'TOOTH', 'Carilla Resina', 180000), material: 'Resina fresada' },
  product('toma', 'COLOR_SERVICE', 'Toma de color', 95000),
  product('chroma', 'ANODIZING', 'Abutment Chroma', 95000),
  product('abutment', 'ABUTMENT', 'Abutment Personalizado', null),
  product('modelos', 'MODEL_SCAN', 'Escaneo de modelos', 40000),
  product('paciente', 'PATIENT_SCAN', 'Escaneo al paciente', 90000),
]

let signedIn: boolean
let email: string
let catalog: CatalogProduct[]
let box: ReturnType<typeof memoryFileBox>
beforeEach(() => {
  signedIn = true
  email = doctor.email
  catalog = CATALOG
  box = memoryFileBox()
  localStorage.clear()
  window.location.hash = ''
})

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
async function server(input: RequestInfo | URL, init?: RequestInit) {
  const req = input instanceof Request ? input : new Request(input, init)
  const path = new URL(req.url).pathname.replace('/api/portal/', '')
  if (path === 'auth/login') signedIn = true
  if (path === 'auth/logout') {
    signedIn = false
    return new Response(null, { status: 204 })
  }
  if (path.startsWith('auth/')) {
    return signedIn ? json(200, { client: { ...doctor, email }, accessToken: 't' }) : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
  }
  return json(200, path === 'products' ? catalog.map(({ price: _price, quoteOnly: _quote, ...p }) => p) : catalog)
}
function open(hash = '') {
  window.location.hash = hash
  const api = createApi({ baseUrl: 'http://api.test', sessionPath: '/api/portal/auth', fetch: server as typeof fetch })
  const deps = { service: createAccountService(api), onSessionExpired: () => () => undefined }
  const view = render(
    <SessionProvider deps={deps}>
      <CartProvider fileBox={box}>
        <App products={createProductsService(api, 'http://api.test')} />
      </CartProvider>
    </SessionProvider>,
  )
  return { user: userEvent.setup(), ...view }
}
type User = ReturnType<typeof userEvent.setup>
const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name })
const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
  })
const press = (user: User, name: string | RegExp) => user.click(screen.getByRole('button', { name }))
const answerIn = (group: string) => within(screen.getByRole('group', { name: group }))
/** Agrega productos y llega al primero de los procedimientos. */
async function start(user: User, ...names: string[]) {
  for (const name of names) await user.click(await screen.findByRole('button', { name: `Agregar ${name} al carrito` }))
  await user.click(screen.getByRole('link', { name: /Continúa tu orden/ }))
  await user.click(await screen.findByRole('link', { name: 'Continuar' }))
}
async function answerCrown(user: User) {
  await user.click(answerIn('Dientes').getByRole('button', { name: /^11,/ }))
  await user.click(answerIn('Dientes').getByRole('button', { name: /^21,/ }))
  await user.click(answerIn('Sobre diente o implante').getByRole('button', { name: 'Sobre diente' }))
  await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: 'No' }))
  await press(user, 'VITA clásica')
  await press(user, 'A2')
}

describe('el carrito', () => {
  it('quien no ha entrado lo llena, y al entrar lo conserva', async () => {
    signedIn = false
    const { user } = open('#/producto/corona')
    const dialog = await screen.findByRole('dialog', { name: 'Corona Zirconio' })
    await user.click(within(dialog).getByRole('button', { name: /al carrito/ }))
    await user.click(within(dialog).getByRole('link', { name: /En tu carrito/ }))
    await title('Tu carrito')
    await user.click(screen.getByRole('link', { name: 'Entrar para continuar' }))
    await user.type(await screen.findByLabelText('Correo'), doctor.email)
    await user.type(screen.getByLabelText('Contraseña'), 'clave-de-prueba')
    await press(user, 'Entrar')
    await title('Tu carrito')
    expect(screen.queryByText(/COP/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Falta responder' })).toBeInTheDocument()
  })

  it('el mismo producto se agrega varias veces y se quita uno a uno', async () => {
    const { user } = open()
    const add = await screen.findByRole('button', { name: 'Agregar Corona Zirconio al carrito' })
    await user.click(add)
    await user.click(add)
    await user.click(screen.getByRole('link', { name: /Continúa tu orden \(2\)/ }))
    await user.click((await screen.findAllByRole('button', { name: 'Quitar Corona Zirconio' }))[0]!)
    await press(user, 'Quitar Corona Zirconio')
    await title('Tu carrito está vacío')
  })

  it('al cerrar la sesión se borra de este aparato, con los archivos', async () => {
    const { user } = open()
    await user.click(await screen.findByRole('button', { name: 'Agregar Corona Zirconio al carrito' }))
    await box.save({ id: '1', file: new File(['x'], 'superior.stl') })
    goTo('#/cuenta')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(box.items).toEqual([]))
    goTo('#/carrito')
    await title('Tu carrito está vacío')
  })

  it('lo que ya no está en su catálogo se avisa y se puede quitar', async () => {
    const { user, unmount } = open()
    await user.click(await screen.findByRole('button', { name: 'Agregar Corona Zirconio al carrito' }))
    unmount()
    catalog = CATALOG.slice(1)
    open('#/carrito')
    expect(await screen.findByText('Este producto ya no está en tu catálogo')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Continuar' })).not.toBeInTheDocument()
  })
})

describe('las preguntas', () => {
  it('una corona, los STL y el resumen con el total', async () => {
    const { user } = open()
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    expect(screen.getByText('Aviso de este producto')).toBeInTheDocument()
    await press(user, 'Continuar')
    expect(await screen.findByText('Elige al menos un diente.')).toBeInTheDocument()
    expect(screen.getByText('Dinos si va sobre diente o sobre implante.')).toBeInTheDocument()
    await answerCrown(user)
    expect(screen.getByText('2 dientes elegidos')).toBeInTheDocument()
    await press(user, 'Continuar')

    await title('¿Qué nos vas a enviar?')
    await press(user, /^Archivos STL/)
    await press(user, 'Continuar')
    expect(screen.getByText(/Todavía no has subido ningún STL/)).toBeInTheDocument()
    const input = screen.getByLabelText('Elegir archivos', { selector: 'input' })
    await user.upload(input, [new File(['solid'], 'superior.stl')])
    await user.upload(input, [new File(['solid'], 'inferior.stl')])
    await press(user, 'Quitar inferior.stl')
    expect(box.items.map((i) => i.file.name)).toEqual(['superior.stl'])
    await press(user, 'Continuar')

    await title('Revisa tu pedido')
    expect(screen.getByText('11, 21')).toBeInTheDocument()
    expect(screen.getByText('VITA A2')).toBeInTheDocument()
    expect(screen.getByText('2 × 255.000 COP = 510.000 COP')).toBeInTheDocument()
    expect(screen.getByText('superior.stl')).toBeInTheDocument()
    expect(screen.getByText('510.000 COP', { selector: 'strong' })).toBeInTheDocument()
  })

  it('implantes, apoyos y toma de color', async () => {
    const { user } = open()
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    await user.type(screen.getByLabelText(/^Dientes: también/), '11-13, 99')
    expect(screen.getByText(/No existe: 99/)).toBeInTheDocument()
    await user.click(answerIn('Sobre diente o implante').getByRole('button', { name: 'Ambas' }))
    await user.click(answerIn('Dientes sobre implante').getByRole('button', { name: '12' }))
    await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: 'Sí' }))
    // En el mismo material de la corona: no se pregunta.
    expect(screen.queryByText('¿En qué material?')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Cantidad de apoyos'), '2')
    await user.click(answerIn('Dientes de los apoyos').getByRole('button', { name: /^14,/ }))
    await user.click(answerIn('Dientes de los apoyos').getByRole('button', { name: /^15,/ }))
    await press(user, /No estoy seguro/)
    await user.click(answerIn('Servicio de toma de color').getByRole('button', { name: 'Sí' }))
    // Los precios salen al final, en el resumen.
    expect(screen.queryByText(/COP/)).not.toBeInTheDocument()
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    await press(user, /^Modelo físico/)
    await press(user, 'Continuar')
    await title('Revisa tu pedido')
    expect(screen.getByText('Sobre implante: 12 · Sobre diente: 11, 13')).toBeInTheDocument()
    expect(screen.getByText('2 apoyos en 14, 15 · Zirconia')).toBeInTheDocument()
    // 3 coronas, 2 apoyos y la toma de color.
    expect(screen.getByText('1.000.000 COP', { selector: 'strong' })).toBeInTheDocument()
  })

  it('si no hay apoyos del material del trabajo, se pregunta en cuál', async () => {
    const { user } = open()
    await start(user, 'Carilla Resina')
    await title('Carilla Resina')
    await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: 'Sí' }))
    await user.click(answerIn('Material de los apoyos').getByRole('button', { name: 'PMMA' }))
    expect(answerIn('Material de los apoyos').getByRole('button', { name: 'PMMA' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('va procedimiento por procedimiento; los servicios preguntan solo lo suyo', async () => {
    const { user } = open()
    await start(user, 'Abutment Chroma', 'Abutment Personalizado', 'Escaneo de modelos', 'Escaneo al paciente')
    await title('Abutment Chroma')
    expect(screen.getByText('Procedimiento 1 de 4')).toBeInTheDocument()
    await press(user, '17 · Cian')
    await press(user, 'Uno más')
    const here = window.location.hash
    goTo('#/pedido/resumen')
    expect((await screen.findAllByText('Falta responder este procedimiento.')).length).toBe(4)
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
    goTo(here)
    await title('Abutment Chroma')
    await press(user, 'Siguiente procedimiento')
    await title('Abutment Personalizado')
    expect(screen.getByText('Registro de mordida')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Cantidad'))
    await press(user, 'Siguiente procedimiento')
    expect(await screen.findByText(/Escribe cuántos necesitas/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Cantidad'), '1')
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo de modelos')
    await user.type(screen.getByLabelText('Indicaciones para el escaneo'), 'Con cuidado')
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo al paciente')
    const day = screen.getByLabelText<HTMLInputElement>('Día y hora')
    await user.type(day, '2027-01-15T09:00')
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByRole('link', { name: 'Responder lo que falta' })).toHaveAttribute('href', '#/pedido/archivos')
    expect(screen.getByText('320.000 COP', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.getByText(/Falta sumar lo que está «A cotizar»/)).toBeInTheDocument()
  })

  it('lo respondido sigue ahí al volver a abrir la página', async () => {
    const { user, unmount } = open()
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    await answerCrown(user)
    const here = window.location.hash
    unmount()
    open(here)
    await title('Corona Zirconio')
    expect(answerIn('Dientes').getByRole('button', { name: /^21,/ })).toHaveAttribute('aria-pressed', 'true')
    goTo('#/pedido/no-existe')
    await title('Tu carrito')
  })

  it('sin errores graves de accesibilidad', async () => {
    const { user, container } = open()
    const serious = async () =>
      (await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })).violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    await answerCrown(user)
    expect(await serious()).toEqual([])
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    await press(user, /^Archivos STL/)
    expect(await serious()).toEqual([])
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(await serious()).toEqual([])
    goTo('#/carrito')
    await title('Tu carrito')
    expect(await serious()).toEqual([])
  })
})
