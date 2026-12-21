// Flujo de Edgar (decisión P7): solo ve el tablero de producción y mueve las órdenes entre
// Recibida, En producción y Lista; no ve inventario, órdenes ni reportes.
import { expect, test } from '@playwright/test'
import { adminApi, createOrder, runId, signIn, USERS } from './support/api'

test('Edgar: solo el tablero; pasa una orden de Recibida a Lista y la devuelve', async ({ page }) => {
  const run = runId()
  const api = await adminApi()
  const order = await createOrder(api, run, 1)
  await api.dispose()

  await signIn(page, USERS.edgar)
  await expect(page.getByRole('heading', { level: 1, name: 'Producción' })).toBeVisible()

  await test.step('no tiene acceso a las pantallas de Camila', async () => {
    await expect(page.getByRole('link', { name: /Inventario|Órdenes|Reportes/ })).toHaveCount(0)
    // Si escribe la dirección de otra pantalla, la app le dice que no tiene acceso y lo lleva a su tablero.
    await page.goto('/#/inventario')
    await expect(page.getByText('Sin acceso')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Inventario de discos' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Ir al tablero' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Producción' })).toBeVisible()
  })

  const card = page.locator('article[data-card]', { hasText: `Orden ${order.number}` })
  const column = (name: string) => page.getByRole('region', { name, exact: true })

  await test.step('la orden nueva aparece en Recibida', async () => {
    await page.goto('/#/produccion')
    await expect(column('Recibida').locator(card)).toBeVisible()
  })

  await test.step('la pasa a En producción y luego a Lista', async () => {
    await card.getByRole('button', { name: 'Pasar a En producción' }).click()
    await expect(column('En producción').locator(card)).toBeVisible()
    await card.getByRole('button', { name: 'Marcar Lista' }).click()
    await expect(column('Lista').locator(card)).toBeVisible()
  })

  await test.step('puede devolverla un paso (P6)', async () => {
    await card.getByRole('button', { name: 'Regresar a En producción' }).click()
    await expect(column('En producción').locator(card)).toBeVisible()
  })
})
