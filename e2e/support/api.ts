// Preparación de datos por la API para las pruebas de punta a punta.
// Todo es ficticio y lleva un sufijo único por corrida, así las pruebas no chocan con lo que ya existe en la base
// (los números y nombres no se reutilizan) y se pueden repetir sin limpiar.
import { expect, request, type APIRequestContext, type Locator, type Page } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000'

/** Usuarios de la semilla del backend (ficticios). La contraseña nunca va en el código: sale del entorno. */
export const USERS = {
  camila: process.env.E2E_CAMILA_EMAIL ?? 'camila@vantia.lab',
  edgar: process.env.E2E_EDGAR_EMAIL ?? 'edgar@vantia.lab',
} as const

export function password() {
  const value = process.env.E2E_PASSWORD
  if (!value) throw new Error('Falta E2E_PASSWORD: la contraseña de los usuarios de la semilla del backend.')
  return value
}

/** Sufijo corto y único por corrida (cabe en el número de orden, que admite hasta 10 caracteres). */
export const runId = () => Date.now().toString(36).slice(-6).toUpperCase()

/** Cliente de la API autenticado como Camila, para dejar listo lo que la prueba no recorre por pantalla. */
export async function adminApi(): Promise<APIRequestContext> {
  const anon = await request.newContext({ baseURL: API_URL })
  const login = await anon.post('/api/auth/login', { data: { email: USERS.camila, password: password() } })
  expect(login.ok(), `login por API: ${login.status()}`).toBeTruthy()
  const { accessToken } = await login.json()
  await anon.dispose()
  return request.newContext({ baseURL: API_URL, extraHTTPHeaders: { authorization: `Bearer ${accessToken}` } })
}

async function post<T>(api: APIRequestContext, path: string, data: unknown): Promise<T> {
  const res = await api.post(`/api${path}`, { data })
  expect(res.ok(), `POST ${path}: ${res.status()} ${await res.text()}`).toBeTruthy()
  return res.json()
}

/** Una referencia nueva de zirconio cuyo color lleva el sufijo: se reconoce en las listas. */
export async function createReference(api: APIRequestContext, run: string) {
  const catalog = (kind: string, name: string) => post<{ id: string }>(api, `/inventory/catalogs/${kind}`, { name })
  const [material, brand, discType, color] = await Promise.all([
    catalog('materials', `Zirconio E2E ${run}`),
    catalog('brands', `Marca E2E ${run}`),
    catalog('disc-types', `Multicapa E2E ${run}`),
    catalog('colors', `E2E${run}`),
  ])
  return post<{ id: string }>(api, '/inventory/references', {
    materialId: material.id,
    brandId: brand.id,
    discTypeId: discType.id,
    colorId: color.id,
    diameter: 98,
    height: 14,
    minStock: 1,
  })
}

/**
 * Una orden de laboratorio con un procedimiento (las órdenes reales llegan importadas, no se recorren aquí).
 * El número de orden admite hasta 5 dígitos: se toma uno al azar de la franja 90000–99999 y, si ya existe, otro.
 */
export async function createOrder(api: APIRequestContext, run: string, pieces = 2) {
  const workType = `Corona E2E ${run}`
  for (let attempt = 0; attempt < 5; attempt++) {
    const number = String(90000 + Math.floor(Math.random() * 10000))
    const res = await api.post('/api/orders', {
      data: { number, client: `Cliente E2E ${run}`, area: 'LAB', procedures: [{ workType, pieces }] },
    })
    if (res.status() === 409) continue
    expect(res.ok(), `POST /orders: ${res.status()} ${await res.text()}`).toBeTruthy()
    const order: { id: string; number: string } = await res.json()
    return { ...order, workType }
  }
  throw new Error('No se encontró un número de orden libre en la franja de pruebas.')
}

/** Inicia sesión por la pantalla de ingreso, como lo hace una persona. */
export async function signIn(page: Page, email: string) {
  await page.goto('/')
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password())
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

/** Elige en un `<select>` la opción cuyo texto contiene `text` (el texto completo lleva material y marca). */
export async function selectOptionContaining(select: Locator, text: string) {
  // Las opciones de un select cerrado no cuentan como texto visible para `hasText`: se buscan en el DOM.
  const valueOf = () => select.evaluate((el: HTMLSelectElement, t) => Array.from(el.options).find((o) => o.text.includes(t))?.value ?? null, text)
  await expect.poll(valueOf, { message: `opción con «${text}»` }).not.toBeNull()
  await select.selectOption((await valueOf())!)
}
