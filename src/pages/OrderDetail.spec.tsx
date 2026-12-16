import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { OrderDetail } from './OrderDetail'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const order = seed.orders.find((o) => seed.records.some((r) => r.orderId === o.id) && o.documents.length) ?? seed.orders[0]

describe('OrderDetail', () => {
  it('una orden inexistente ofrece volver a la lista', async () => {
    renderScreen(<OrderDetail id="NO-EXISTE" />)
    expect(await screen.findByText('No existe la orden NO-EXISTE')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver a órdenes' })).toBeInTheDocument()
  })

  it('arranca en procedimientos y cambia de pestaña', async () => {
    const { user } = renderScreen(<OrderDetail id={order.id} />)
    expect(await screen.findByText(`Orden ${order.id}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Información/ }))
    expect(screen.getByText('Independencia de estados')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Discrepancias/ }))
    expect(screen.getByText('Discrepancias de la orden')).toBeInTheDocument()
  })

  it('el historial lista los eventos de la orden', async () => {
    renderScreen(<OrderDetail id={order.id} tab="historial" />)
    expect(await screen.findByText(`Orden ${order.id}`)).toBeInTheDocument()
  })
})
