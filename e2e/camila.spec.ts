// Flujo de Camila de punta a punta: ingresa discos con su factura, entrega uno a Edgar con número,
// verifica un fresado de una orden y lo ve en el consolidado.
import { expect, test } from '@playwright/test'
import { adminApi, createOrder, createReference, runId, selectOptionContaining, signIn, USERS } from './support/api'

test('Camila: ingreso → entrega → verificación → consolidado', async ({ page, isMobile }) => {
  const run = runId()
  const api = await adminApi()
  await createReference(api, run)
  const order = await createOrder(api, run, 2)
  await api.dispose()
  const refName = `E2E${run}`

  await test.step('inicia sesión', async () => {
    await signIn(page, USERS.camila)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  })

  await test.step('registra el ingreso de 2 discos con su factura', async () => {
    await page.goto('/#/inventario')
    await page.getByRole('button', { name: 'Registrar ingreso' }).click()
    const dialog = page.getByRole('dialog', { name: 'Registrar ingreso de discos nuevos' })
    await dialog.getByLabel('Número de factura').fill(`FAC-E2E-${run}`)
    await dialog.getByLabel(/^Proveedor/).fill(`Proveedor E2E ${run}`)
    await selectOptionContaining(dialog.getByRole('combobox', { name: 'Referencia 1', exact: true }), refName)
    await dialog.getByLabel('Cantidad de la referencia 1').fill('2')
    await dialog.getByRole('button', { name: 'Registrar 2 discos' }).click()
    await expect(dialog).toBeHidden()
  })

  await test.step('entrega un disco a Edgar con el número que sugiere el servidor', async () => {
    await page.getByRole('button', { name: 'Entregar disco' }).click()
    const dialog = page.getByRole('dialog', { name: 'Entregar disco' })
    await dialog.getByLabel('Buscar referencia').fill(refName)
    await dialog.getByRole('button', { name: new RegExp(refName) }).click()
    await dialog.getByRole('radiogroup', { name: 'Disco' }).getByRole('radio').first().click()
    // La sugerencia viene del servidor: se espera a que llene el número.
    await expect(dialog.getByLabel('Número del disco')).not.toHaveValue('')
    await selectOptionContaining(dialog.getByRole('combobox', { name: 'Persona que recibe' }), 'Edgar')
    await dialog.getByRole('button', { name: 'Confirmar entrega' }).click()
    await expect(dialog).toBeHidden()
  })

  await test.step('verifica las 2 piezas fresadas con ese disco', async () => {
    await page.goto(`/#/ordenes/${order.id}`)
    await page.getByRole('button', { name: 'Verificar fresados' }).click()
    await page.getByRole('button', { name: new RegExp(order.workType) }).click()
    // Las 2 piezas que faltan ya vienen propuestas.
    await page.getByRole('combobox', { name: 'Disco utilizado' }).fill(refName)
    await page.getByRole('option', { name: new RegExp(refName) }).click()
    await page.getByRole('button', { name: 'Ver resumen' }).click()
    await page.getByRole('button', { name: 'Confirmar registro' }).click()
    await expect(page.getByRole('heading', { name: 'Trabajo verificado' })).toBeVisible()
    await page.getByRole('button', { name: 'Volver a la orden' }).click()
    await expect(page.getByText('2 de 2 válidas · Completo')).toBeVisible()
  })

  await test.step('el consolidado cuenta las piezas por procedimiento', async () => {
    await page.goto('/#/reportes')
    await page.getByRole('navigation', { name: 'Reportes' }).getByRole('button', { name: 'Por procedimiento' }).click()
    // El procedimiento de esta corrida cuenta exactamente las 2 piezas verificadas:
    // en escritorio es una fila de la tabla; en el celular, una tarjeta con sus datos.
    const pieces = isMobile
      ? page.locator('dl', { hasText: order.workType }).locator('dt:text-is("Piezas") + dd')
      : page
          .getByRole('row', { name: new RegExp(order.workType) })
          .getByRole('cell')
          .nth(1)
    await expect(pieces).toHaveText('2')
  })
})
