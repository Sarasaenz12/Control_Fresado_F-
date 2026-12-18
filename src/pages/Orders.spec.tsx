import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { OrdersPage } from './Orders'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const total = seed.orders.length
const counter = (n: number) => `${n} de ${total} órdenes`

describe('OrdersPage', () => {
  it('lista todas las órdenes y busca por número', async () => {
    location.hash = '#/ordenes'
    const { user } = renderScreen(<OrdersPage />)
    expect(await screen.findByText(counter(total))).toBeInTheDocument()
    const o = seed.orders[0]
    await user.type(screen.getByPlaceholderText(/N\.º de orden/), o.id)
    expect(screen.getByText(new RegExp(`^\\d+ de ${total} órdenes$`))).not.toHaveTextContent(counter(total))
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(screen.getByText(counter(total))).toBeInTheDocument()
  })

  it('el panel de filtros filtra y cuenta los activos', async () => {
    location.hash = '#/ordenes'
    const { user } = renderScreen(<OrdersPage />)
    await user.click(await screen.findByRole('button', { name: /^Filtros/ }))
    const panel = screen.getByText('Estado de pago').closest('div')!
    const [, payment, procedure, area, origin] = within(panel).getAllByRole('combobox')
    await user.selectOptions(payment, within(payment).getAllByRole('option')[1])
    await user.selectOptions(procedure, within(procedure).getAllByRole('option')[1])
    await user.selectOptions(area, within(area).getAllByRole('option')[1])
    await user.selectOptions(origin, within(origin).getAllByRole('option')[1])
    const [from, to] = panel.querySelectorAll<HTMLInputElement>('input[type="date"]')
    await user.type(from, '2020-01-01')
    await user.type(to, '2030-12-31')
    await user.click(within(panel).getByRole('checkbox'))
    expect(screen.getByRole('button', { name: /^Filtros/ })).toHaveTextContent('7')
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(location.hash).toBe('#/ordenes')
    expect(screen.getByText(counter(total))).toBeInTheDocument()
  })

  it('la ruta preselecciona estado y cotización, y abre una orden o la revisión', async () => {
    location.hash = '#/ordenes?estado=verificado&cotizacion=1'
    const { user } = renderScreen(<OrdersPage />)
    expect(await screen.findByText('Estado de verificación')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Filtros/ })).toHaveTextContent('2')
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    await user.type(screen.getByPlaceholderText(/N\.º de orden/), seed.orders[0].id)
    await user.click(screen.getAllByText(seed.orders[0].id)[0])
    expect(location.hash).toBe('#/ordenes/' + seed.orders[0].id)
    await user.click(screen.getByRole('button', { name: /Revisión documental/ }))
    expect(location.hash).toBe('#/ordenes/revision')
  })

  it('«Nueva orden» abre el modal, también desde la ruta', async () => {
    location.hash = '#/ordenes?nueva=1'
    const { user } = renderScreen(<OrdersPage />)
    expect(await screen.findByText('Selecciona cómo quieres registrar la orden')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(location.hash).toBe('#/ordenes')
    await user.click(screen.getByRole('button', { name: 'Nueva orden' }))
    expect(screen.getByText('Selecciona cómo quieres registrar la orden')).toBeInTheDocument()
  })
})
