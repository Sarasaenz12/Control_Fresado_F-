// El pedido de punta a punta, contra un servidor simulado. La boca en 3D no existe aquí: quedan los números.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { createApi } from '../../../services/api/client'
import { App } from '../../App'
import { CartProvider } from '../../cart/CartProvider'
import { memoryFileBox } from '../../cart/memoryFileBox.testing'
import type { CatalogProduct } from '../../domain/products'
import { createAccountService } from '../../services/accountService'
import { createOrdersService } from '../../services/ordersService'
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
const SERVICES: CatalogProduct['questions'][] = ['ABUTMENT', 'ABUTMENT_COLOR', 'IMPLANT_PARTS', 'MODEL_PRINT', 'ASSISTANCE', 'COLOR_SERVICE']
const product = (id: string, questions: CatalogProduct['questions'], name: string, price: number | null): CatalogProduct => ({
  ...sheet,
  id,
  category: SERVICES.includes(questions) ? 'SERVICE' : 'CROWN',
  questions,
  name,
  price,
  quoteOnly: price === null,
})
const CATALOG = [
  { ...product('corona', 'CROWN', 'Corona Zirconio', 255000), material: 'Zirconia', note: 'Aviso de este producto' },
  { ...product('apoyo', 'SUPPORT', 'Apoyo Zirconio', 70000), material: 'Zirconia' },
  { ...product('apoyo2', 'SUPPORT', 'Apoyo PMMA', 30000), material: 'PMMA' },
  product('encia', 'GINGIVA', 'Integración Gingival CAD/CAM', 55000),
  { ...product('provisional', 'PROVISIONAL', 'Provisional PMMA', 55000), material: 'PMMA' },
  { ...product('resina', 'TOOTH', 'Carilla Resina', 180000), material: 'Resina fresada' },
  product('toma', 'COLOR_SERVICE', 'Toma de color', 95000),
  product('chroma', 'ABUTMENT_COLOR', 'Abutment Chroma', 95000),
  product('aditamentos', 'IMPLANT_PARTS', 'Aditamentos', 395000),
  product('asistencia', 'ASSISTANCE', 'Asistencia', 100000),
  product('impreso', 'MODEL_PRINT', 'Impresión de modelo', 50000),
  product('abutment', 'ABUTMENT', 'Abutment Personalizado', null),
  product('modelos', 'MODEL_SCAN', 'Escaneo de modelos', 40000),
  product('paciente', 'PATIENT_SCAN', 'Escaneo al paciente', 90000),
]

let signedIn: boolean
let email: string
let catalog: CatalogProduct[]
let failing: boolean
let verified: boolean
/** Los pedidos que llegaron, y con qué error se rechaza el siguiente. */
let orders: Record<string, unknown>[]
let rejection: { status: number; code: string; message: string } | null
let contact: Record<string, unknown>
/** Nombres de los archivos que no suben, y los que ya subieron. */
let broken: string[]
let uploaded: string[]
let box: ReturnType<typeof memoryFileBox>
beforeEach(() => {
  signedIn = true
  email = doctor.email
  catalog = CATALOG
  failing = false
  verified = true
  orders = []
  rejection = null
  contact = { phone: '300 000 0000', email: null, address: 'Calle 1 # 2-3', transferKey: '@llave-demo', hasTransferQr: true }
  broken = []
  uploaded = []
  vi.stubGlobal('XMLHttpRequest', FakeUpload)
  box = memoryFileBox()
  localStorage.clear()
  window.location.hash = ''
})

/** Los archivos suben con XMLHttpRequest, para poder decir el avance. */
class FakeUpload {
  upload: { onprogress?: (e: object) => void } = {}
  status = 201
  responseText = '{}'
  withCredentials = false
  onload = () => undefined
  open = () => undefined
  setRequestHeader = () => undefined
  send(form: FormData) {
    const { name } = form.get('file') as File
    this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 })
    if (broken.includes(name)) this.status = 500
    else uploaded.push(name)
    setTimeout(this.onload)
  }
}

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
    return signedIn
      ? json(200, { client: { ...doctor, email, emailVerified: verified }, accessToken: 't' })
      : json(401, { status: 401, code: 'UNAUTHENTICATED', message: 'x' })
  }
  if (path === 'me') return json(200, { ...doctor, email, emailVerified: verified })
  if (path === 'me/email-confirmation') return new Response(null, { status: 204 })
  if (path === 'me/contact') return json(200, contact)
  if (path === 'orders') {
    if (rejection) {
      const body = rejection
      rejection = null
      return json(body.status, body)
    }
    orders.push(await req.json())
    return json(201, { id: 'o1', number: 'D001', dueDate: '2026-12-31', total: 663000, mayChange: false, nextSteps: ['Lleva el modelo.'] })
  }
  if (failing) return json(500, { status: 500, code: 'INTERNAL', message: 'El servidor no responde.' })
  return json(200, path === 'products' ? catalog.map(({ price: _price, quoteOnly: _quote, ...p }) => p) : catalog)
}
function open(hash = '') {
  window.location.hash = hash
  const api = createApi({ baseUrl: 'http://api.test', sessionPath: '/api/portal/auth', fetch: server as typeof fetch })
  const deps = { service: createAccountService(api), onSessionExpired: () => () => undefined }
  const view = render(
    <SessionProvider deps={deps}>
      <CartProvider fileBox={box}>
        <App products={createProductsService(api, 'http://api.test')} orders={createOrdersService(api, 'http://api.test')} />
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
/** El paciente, que se pregunta primero. */
async function answerPatient(user: User, identification?: string) {
  await title('Empecemos por el paciente')
  await user.type(screen.getByLabelText('Nombre y apellido del paciente'), 'Paciente Demo')
  if (identification) await user.type(screen.getByLabelText('Número de identificación del paciente'), identification)
  await user.click(screen.getByRole('checkbox', { name: /autorización del paciente/ }))
  await press(user, 'Continuar')
}
/** Agrega productos, dice el paciente y llega al primero de los procedimientos. */
async function start(user: User, ...names: string[]) {
  await addAndContinue(user, ...names)
  await answerPatient(user, names.includes('Escaneo al paciente') ? '123' : undefined)
}
async function addAndContinue(user: User, ...names: string[]) {
  for (const name of names) await user.click(await screen.findByRole('button', { name: `Agregar ${name} al carrito` }))
  await user.click(screen.getByRole('link', { name: /^Tu carrito/ }))
  await user.click(await screen.findByRole('link', { name: 'Continuar' }))
}
async function answerCrown(user: User) {
  await user.click(answerIn('Dientes').getByRole('button', { name: /^11,/ }))
  await user.click(answerIn('Dientes').getByRole('button', { name: /^21,/ }))
  await user.click(answerIn('Sobre diente o implante').getByRole('button', { name: 'Sobre diente' }))
  await user.click(answerIn('Encía adicional').getByRole('button', { name: 'No' }))
  await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: 'No' }))
  await press(user, 'VITA clásica')
  await press(user, 'A2')
}

/** Los últimos datos: prioridad y pago. */
async function answerDetails(user: User, { priority = /^Normal/, payment = /^Transferencia/ } = {}) {
  await title('Ya casi terminas')
  await press(user, priority)
  await press(user, payment)
}
/** Una corona con su STL, hasta el resumen. */
async function reachSummary(user: User, options?: Parameters<typeof answerDetails>[1]) {
  await start(user, 'Corona Zirconio')
  await title('Corona Zirconio')
  await answerCrown(user)
  await press(user, 'Continuar')
  await title('¿Qué nos vas a enviar?')
  await press(user, /^Archivos STL/)
  await press(user, /^STL para diseño/)
  await user.upload(screen.getByLabelText('Elegir archivos', { selector: 'input' }), [new File(['a'], 'superior.stl'), new File(['b'], 'inferior.stl')])
  await press(user, 'Continuar')
  await answerDetails(user, options)
  await press(user, 'Revisar mi pedido')
  await title('Revisa tu pedido')
}
async function acceptAndSend(user: User) {
  await user.click(screen.getByRole('checkbox', { name: /información es correcta/ }))
  await press(user, 'Enviar pedido')
}

const answerAbutment = async (user: ReturnType<typeof open>['user'], info: 'Digital' | 'Análoga' = 'Análoga') => {
  await user.click(answerIn('Información del implante').getByRole('button', { name: info }))
  await user.click(answerIn('Dientes').getByRole('button', { name: /^11,/ }))
}

describe('el carrito', () => {
  it('quien no ha entrado lo llena, y al entrar lo conserva', async () => {
    signedIn = false
    const { user } = open('#/producto/corona')
    const dialog = await screen.findByRole('dialog', { name: 'Corona Zirconio' })
    await user.click(within(dialog).getByRole('button', { name: /al carrito/ }))
    await user.click(within(dialog).getByRole('link', { name: /Ver mi carrito/ }))
    await title('Tu carrito')
    await user.click(screen.getByRole('link', { name: 'Entrar para continuar' }))
    await user.type(await screen.findByLabelText('Correo'), doctor.email)
    await user.type(screen.getByLabelText('Contraseña'), 'clave-de-prueba')
    await press(user, 'Entrar')
    await title('Tu carrito')
    expect(screen.queryByText(/COP/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute('href', '#/pedido/paciente')
  })

  it('el mismo producto se agrega varias veces y se quita uno a uno', async () => {
    const { user } = open()
    const add = await screen.findByRole('button', { name: 'Agregar Corona Zirconio al carrito' })
    await user.click(add)
    await user.click(add)
    await user.click(screen.getByRole('link', { name: 'Tu carrito: 2' }))
    await user.click((await screen.findAllByRole('button', { name: 'Quitar Corona Zirconio' }))[0]!)
    await press(user, 'Quitar Corona Zirconio')
    expect(await title('Tu carrito está vacío')).toBeInTheDocument()
  })

  it('después de agregar se ve la cantidad, con − y +', async () => {
    const { user } = open()
    const add = await screen.findByRole('button', { name: 'Agregar Corona Zirconio al carrito' })
    expect(add).toHaveTextContent('Agregar al carrito')
    await user.click(add)
    await user.click(add)
    expect(add).toHaveTextContent('+')
    expect(screen.getByText('2', { selector: '.qty' })).toHaveTextContent('2 en tu carrito')
    expect(screen.getByRole('link', { name: 'Tu carrito: 2' })).toHaveAttribute('href', '#/carrito')
    const less = screen.getByRole('button', { name: 'Quitar uno de Corona Zirconio' })
    await user.click(less)
    await user.click(less)
    expect(add).toHaveTextContent('Agregar al carrito')
    expect(add).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Tu carrito' })).toBeInTheDocument()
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
    expect(screen.getByText('Dinos si son para diseño o para fresado.')).toBeInTheDocument()
    await press(user, /^STL para fresado/)
    expect(screen.getByText(/asumes la responsabilidad/)).toBeInTheDocument()
    await press(user, 'Continuar')
    expect(screen.getByText('Sube al menos un archivo STL para continuar.')).toBeInTheDocument()
    const input = screen.getByLabelText('Elegir archivos', { selector: 'input' })
    await user.upload(input, [new File(['solid'], 'superior.stl')])
    await user.upload(input, [new File(['solid'], 'inferior.stl')])
    await press(user, 'Quitar inferior.stl')
    expect(box.items.map((i) => i.file.name)).toEqual(['superior.stl'])
    await press(user, 'Continuar')
    await answerDetails(user)
    await press(user, 'Revisar mi pedido')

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
    await user.click(answerIn('Encía adicional').getByRole('button', { name: /^Esperar el diseño/ }))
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
    await answerDetails(user)
    await press(user, 'Revisar mi pedido')
    await title('Revisa tu pedido')
    expect(screen.getByText('Sobre implante: 12 · Sobre diente: 11, 13')).toBeInTheDocument()
    expect(screen.getByText('2 apoyos en 14, 15 · Zirconia')).toBeInTheDocument()
    // 3 coronas, 2 apoyos y la toma de color.
    expect(screen.getByText('1.000.000 COP', { selector: 'strong' })).toBeInTheDocument()
  })

  it('la encía adicional por diente, y un provisional con sus colores', async () => {
    const { user } = open()
    await start(user, 'Corona Zirconio', 'Provisional PMMA')
    await title('Corona Zirconio')
    expect(screen.getByText(/Si tu caso requiere cerámica estética, te lo informamos para cotizar/)).toBeInTheDocument()
    await answerCrown(user)
    await user.click(answerIn('Encía adicional').getByRole('button', { name: 'Sí' }))
    await press(user, 'Siguiente procedimiento')
    expect(await screen.findByText('Elige en qué dientes va la encía.')).toBeInTheDocument()
    await user.click(answerIn('Dientes con encía').getByRole('button', { name: /^11,/ }))
    await press(user, 'Siguiente procedimiento')
    await title('Provisional PMMA')
    expect(screen.queryByText('¿Tu trabajo requiere encía adicional?')).not.toBeInTheDocument()
    expect(screen.queryByText('¿Qué guía de color usas?')).not.toBeInTheDocument()
    await user.click(answerIn('Dientes').getByRole('button', { name: /^21,/ }))
    await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: /^Esperar el diseño/ }))
    await press(user, /^No estoy seguro/)
    await user.click(answerIn('Color del provisional').getByRole('button', { name: 'B1' }))
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByText('En 11')).toBeInTheDocument()
    expect(screen.getByText('VITA B1')).toBeInTheDocument()
    expect(screen.getByText('1 × 55.000 COP = 55.000 COP', { selector: '.charges li:nth-child(2) span' })).toBeInTheDocument()
    // Dos coronas, una encía y un provisional; los apoyos quedan por cotizar.
    expect(screen.getByText('620.000 COP', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.getByText(/Falta sumar lo que está «A cotizar»/)).toBeInTheDocument()
  })

  it('si no hay apoyos del material del trabajo, no se ofrecen', async () => {
    const { user } = open()
    await start(user, 'Carilla Resina')
    await title('Carilla Resina')
    expect(screen.queryByText('¿Necesitas apoyos adicionales?')).not.toBeInTheDocument()
  })

  it('va procedimiento por procedimiento; los servicios preguntan solo lo suyo', async () => {
    const { user } = open()
    await start(user, 'Abutment Chroma', 'Abutment Personalizado', 'Escaneo de modelos', 'Escaneo al paciente')
    await title('Abutment Chroma')
    expect(screen.getByText('Procedimiento 1 de 4')).toBeInTheDocument()
    await user.click(answerIn('Dientes').getByRole('button', { name: /^11,/ }))
    await press(user, /^Dos colores/)
    await user.click(answerIn('Color del anodizado').getByRole('button', { name: '17 · Cian' }))
    const here = window.location.hash
    goTo('#/pedido/resumen')
    expect((await screen.findAllByText('Falta responder este procedimiento.')).length).toBe(4)
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
    goTo(here)
    await title('Abutment Chroma')
    await user.click(answerIn('Segundo color del anodizado').getByRole('button', { name: '17 · Cian' }))
    await press(user, 'Siguiente procedimiento')
    expect(await screen.findByText('Elige dos colores distintos.')).toBeInTheDocument()
    await user.click(answerIn('Segundo color del anodizado').getAllByRole('button')[0]!)
    await press(user, 'Siguiente procedimiento')
    await title('Abutment Personalizado')
    expect(screen.getByText(/VANTIA te envía la cotización/)).toBeInTheDocument()
    await answerAbutment(user)
    expect(screen.getByText('Registro oclusal')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Referencia del scan body'), 'ABC')
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo de modelos')
    await user.clear(screen.getByLabelText('Cantidad'))
    await press(user, 'Siguiente procedimiento')
    expect(await screen.findByText(/Escribe cuántos necesitas/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Cantidad'), '1')
    expect(screen.getByText('¿Cuántos modelos vas a enviar?')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Indicaciones para el escaneo'), 'Con cuidado')
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo al paciente')
    const day = screen.getByLabelText<HTMLInputElement>('Día y hora')
    await user.type(day, '2027-01-15T09:00')
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    // La información análoga del implante llega con el modelo: solo STL no alcanza.
    expect(answerIn('Cómo llega tu caso').getAllByRole('button')).toHaveLength(2)
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByRole('link', { name: 'Responder lo que falta' })).toHaveAttribute('href', '#/pedido/archivos')
    expect(screen.getByText('320.000 COP', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.getByText(/Falta sumar lo que está «A cotizar»/)).toBeInTheDocument()
  })

  it('los aditamentos ofrecen la asistencia; la impresión exige STL y las citas solo avisan', async () => {
    const { user } = open()
    await start(user, 'Aditamentos', 'Impresión de modelo', 'Toma de color')
    await title('Aditamentos')
    await user.click(answerIn('Información del implante').getByRole('button', { name: 'Análoga' }))
    expect(screen.getByText('El montaje de los modelos articulados')).toBeInTheDocument()
    await press(user, 'Siguiente procedimiento')
    expect(await screen.findByText('Dinos si necesitas asistencia.')).toBeInTheDocument()
    await user.click(answerIn('Asistencia').getByRole('button', { name: 'Sí' }))
    await press(user, 'Siguiente procedimiento')
    await title('Impresión de modelo')
    expect(screen.getByText('Se imprime desde tus STL')).toBeInTheDocument()
    await press(user, 'Siguiente procedimiento')
    await title('Toma de color')
    expect(screen.getByText('Se agenda contigo')).toBeInTheDocument()
    expect(screen.queryByLabelText('Cantidad')).not.toBeInTheDocument()
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    expect(answerIn('Cómo llega tu caso').getAllByRole('button')).toHaveLength(1)
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByText('640.000 COP', { selector: 'strong' })).toBeInTheDocument()
  })

  it('si vuelve al carrito, «Continuar» empieza otra vez por el paciente y el primer procedimiento', async () => {
    const { user } = open()
    await start(user, 'Abutment Personalizado', 'Escaneo de modelos')
    await title('Abutment Personalizado')
    await answerAbutment(user)
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo de modelos')
    goTo('#/carrito')
    await user.click(await screen.findByRole('link', { name: 'Continuar' }))
    await title('Empecemos por el paciente')
    expect(screen.getByLabelText('Nombre y apellido del paciente')).toHaveValue('Paciente Demo')
    await press(user, 'Continuar')
    await title('Abutment Personalizado')
    await press(user, 'Siguiente procedimiento')
    await title('Escaneo de modelos')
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

  it('los archivos: hay que elegir cómo llega el caso, se pueden soltar encima y se dice cuál no sirve', async () => {
    const { user } = open()
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    await answerCrown(user)
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    await press(user, 'Continuar')
    expect(screen.getByText('Elige una opción.')).toBeInTheDocument()
    await press(user, /^Archivos STL/)
    expect(screen.queryByText('Elige una opción.')).not.toBeInTheDocument()
    await press(user, /^STL para diseño/)

    const zone = screen.getByText('Elegir archivos', { selector: 'strong' }).closest('label')!
    fireEvent.dragOver(zone)
    expect(zone).toHaveClass('over')
    fireEvent.dragLeave(zone)
    expect(zone).not.toHaveClass('over')
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['x'], 'foto.jpg'), new File(['x'], 'programa.exe')] } })
    expect(await screen.findByText('foto.jpg')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('«programa.exe» no se puede subir')
    expect(box.items.map((i) => i.file.name)).toEqual(['foto.jpg'])

    // Una foto no es un escaneo: sin un STL no se sigue.
    await press(user, 'Continuar')
    expect(screen.getByText('Sube al menos un archivo STL para continuar.')).toBeInTheDocument()
    await press(user, 'Continuar')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('¿Qué nos vas a enviar?')
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['x'], 'superior.stl')] } })
    await screen.findByText('superior.stl')
    await press(user, 'Continuar')
    expect(await title('Ya casi terminas')).toBeInTheDocument()
  })

  it('desde el resumen se quita un procedimiento, y sin ninguno vuelve al carrito', async () => {
    const { user } = open()
    await start(user, 'Abutment Personalizado')
    await title('Abutment Personalizado')
    await answerAbutment(user, 'Digital')
    await press(user, 'Continuar')
    await title('¿Qué nos vas a enviar?')
    await press(user, /^Archivos STL/)
    // Un servicio no se fresa.
    expect(screen.queryByText('¿Para qué son tus STL?')).not.toBeInTheDocument()
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByText('Falta subir tus archivos STL.')).toBeInTheDocument()
    // Todo está por cotizar: no hay suma que mostrar.
    expect(screen.getByText('A cotizar', { selector: 'strong' })).toBeInTheDocument()
    await press(user, 'Quitar Abutment Personalizado')
    expect(await title('Tu carrito está vacío')).toBeInTheDocument()
  })

  it('«Ambas» pide primero los dientes, y sin toma de color en su lista VANTIA lo confirma', async () => {
    catalog = CATALOG.filter((p) => p.questions !== 'COLOR_SERVICE')
    const { user } = open()
    await start(user, 'Corona Zirconio')
    await title('Corona Zirconio')
    await user.click(answerIn('Sobre diente o implante').getByRole('button', { name: 'Ambas' }))
    expect(screen.getByText('Primero elige los dientes, arriba.')).toBeInTheDocument()
    await user.click(answerIn('Apoyos adicionales').getByRole('button', { name: 'Sí' }))
    // Desde vacío, el botón empieza en uno.
    await press(user, 'Uno más')
    expect(screen.getByLabelText('Cantidad de apoyos')).toHaveValue('1')
    await press(user, /No estoy seguro/)
    expect(screen.getByText(/VANTIA confirma el color/)).toBeInTheDocument()
    expect(screen.queryByText('Servicio de toma de color')).not.toBeInTheDocument()
  })

  it('para seguir el pedido hay que haber entrado', async () => {
    signedIn = false
    open('#/pedido/resumen')
    expect(await screen.findByText('Entra a tu cuenta para continuar tu pedido.')).toBeInTheDocument()
  })

  it('si el servidor no responde lo dice y deja intentar de nuevo', async () => {
    failing = true
    const { user } = open('#/carrito')
    await title('No pudimos abrir tu pedido')
    failing = false
    await press(user, 'Intentar de nuevo')
    expect(await title('Tu carrito está vacío')).toBeInTheDocument()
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
    goTo('#/pedido/datos')
    await answerDetails(user)
    expect(await serious()).toEqual([])
    goTo('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(await serious()).toEqual([])
    goTo('#/carrito')
    await title('Tu carrito')
    expect(await serious()).toEqual([])
  })
})

describe('enviar el pedido', () => {
  it('al recargar la página solo hay que volver a escribir el paciente', async () => {
    const { user, unmount } = open()
    await reachSummary(user)
    expect(screen.getByText('Paciente Demo')).toBeInTheDocument()
    unmount()
    open('#/pedido/resumen')
    await title('Revisa tu pedido')
    expect(screen.getByText('Faltan los datos del paciente.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Responder lo que falta' }))
    await answerPatient(user)
    await title('Revisa tu pedido')
    expect(screen.getByRole('button', { name: 'Enviar pedido' })).toBeInTheDocument()
  })

  it('pide paciente con autorización, prioridad y pago; el servidor recibe todo y dice el número y cómo pagar', async () => {
    const { user } = open()
    await reachSummary(user, { priority: /^Prime/ })
    expect(screen.getByText('153.000 COP')).toBeInTheDocument()
    expect(screen.getByText('663.000 COP', { selector: 'strong' })).toBeInTheDocument()
    await press(user, 'Enviar pedido')
    expect(screen.getByText('Marca la casilla para poder enviar tu pedido.')).toBeInTheDocument()
    expect(orders).toEqual([])
    await acceptAndSend(user)

    await title('Tu orden es la D001')
    expect(orders).toEqual([
      {
        requestKey: expect.stringMatching(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/),
        items: [{ productId: 'corona', teeth: [11, 21], quantity: 2, color: 'VITA A2', answers: { mounting: 'TOOTH' }, price: 255000 }],
        priority: 'PRIME',
        paymentMethod: 'TRANSFER',
        observations: null,
        pendingCase: null,
        scanUse: 'DESIGN',
        patient: { name: 'Paciente Demo', identification: null },
        patientConsent: true,
        accepted: true,
      },
    ])
    expect(uploaded).toEqual(['superior.stl', 'inferior.stl'])
    expect(screen.getByText(/Entrega estimada: 31\/12\/2026/)).toBeInTheDocument()
    expect(await screen.findByText('@llave-demo')).toBeInTheDocument()
    expect(screen.getByAltText(/Código QR/)).toHaveAttribute('src', 'http://api.test/api/portal/transfer-qr')
    // El carrito y los archivos salen de este aparato.
    expect(box.items).toEqual([])
    goTo('#/carrito')
    await title('Tu carrito está vacío')
  })

  it('no deja seguir sin lo obligatorio; el escaneo al paciente pide su identificación', async () => {
    const { user } = open()
    await addAndContinue(user, 'Escaneo al paciente')
    await title('Empecemos por el paciente')
    await press(user, 'Continuar')
    for (const problem of [/nombre y el apellido/, /necesitamos su identificación/, /Sin la autorización/])
      expect(await screen.findByText(problem)).toBeInTheDocument()
    await answerPatient(user, '123')
    await title('Escaneo al paciente')
    fireEvent.change(screen.getByLabelText('Día y hora'), { target: { value: '2027-01-15T09:00' } })
    await press(user, 'Continuar')
    await title('Ya casi terminas')
    await press(user, 'Revisar mi pedido')
    for (const problem of [/qué tan rápido lo quieres\./, /cómo vas a pagar\./]) expect(await screen.findByText(problem)).toBeInTheDocument()
    await answerDetails(user, { payment: /^Efectivo/ })
    await user.type(screen.getByLabelText('Observaciones'), 'Llamar antes')
    await press(user, 'Revisar mi pedido')
    await title('Revisa tu pedido')
    expect(screen.getByText('Llamar antes')).toBeInTheDocument()
    await acceptAndSend(user)
    await title('Tu orden es la D001')
    expect(orders[0]).toMatchObject({
      observations: 'Llamar antes',
      patient: { identification: '123' },
      items: [{ answers: { preferredDate: '2027-01-15T09:00' } }],
    })
    expect(await screen.findByText(/oficina de VANTIA: Calle 1/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Qué sigue' })).getByText('Lleva el modelo.')).toBeInTheDocument()
    expect(screen.queryByText('@llave-demo')).not.toBeInTheDocument()
  })

  it('sin el correo confirmado no se envía', async () => {
    verified = false
    const { user } = open()
    await reachSummary(user)
    expect(screen.queryByRole('button', { name: 'Enviar pedido' })).not.toBeInTheDocument()
    await press(user, 'Ya lo confirmé')
    expect(await screen.findByText(/Todavía no aparece confirmado/)).toBeInTheDocument()
    verified = true
    await press(user, 'Ya lo confirmé')
    expect(await screen.findByRole('button', { name: 'Enviar pedido' })).toBeInTheDocument()
  })

  it('si un precio cambió lo dice y muestra el nuevo antes de enviar', async () => {
    const { user } = open()
    await reachSummary(user)
    rejection = { status: 409, code: 'PRICES_CHANGED', message: 'Los precios cambiaron mientras armabas tu pedido.' }
    catalog = CATALOG.map((p) => (p.id === 'corona' ? { ...p, price: 300000 } : p))
    await acceptAndSend(user)
    expect(await screen.findByText(/Los precios cambiaron/)).toBeInTheDocument()
    expect(screen.getByText('600.000 COP', { selector: 'strong' })).toBeInTheDocument()
    await acceptAndSend(user)
    await title('Tu orden es la D001')
  })

  it('reintentar es el mismo envío; si algo cambia es otro', async () => {
    const { user } = open()
    await reachSummary(user)
    const sentKey = () => (JSON.parse(localStorage.getItem('vantia-carrito')!) as { requestKey: string | null }).requestKey
    const fail = async () => {
      rejection = { status: 500, code: 'INTERNAL', message: 'x' }
      await acceptAndSend(user)
      await screen.findByText(/El servidor tuvo un problema/)
      return sentKey()
    }
    const first = await fail()
    expect(first).toBeTruthy()
    expect(await fail()).toBe(first)
    goTo('#/pedido/datos')
    await title('Ya casi terminas')
    await press(user, /^Prime/)
    expect(sentKey()).toBeNull()
  })

  it('si un archivo no sube, la orden ya entró y se puede reintentar', async () => {
    broken = ['inferior.stl']
    contact = { ...contact, transferKey: null, hasTransferQr: false }
    const { user } = open()
    await reachSummary(user)
    await acceptAndSend(user)
    await title('Tu orden es la D001')
    expect(await screen.findByText('VANTIA te confirma a dónde transferir.')).toBeInTheDocument()
    expect(screen.getByText('inferior.stl')).toBeInTheDocument()
    broken = []
    await press(user, 'Subirlos otra vez')
    await waitFor(() => expect(screen.queryByText('inferior.stl')).not.toBeInTheDocument())
    expect(uploaded).toEqual(['superior.stl', 'inferior.stl'])
  })
})
