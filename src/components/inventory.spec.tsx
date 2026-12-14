import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { stockByReference } from '../domain/inventory'
import { renderScreen } from '../test/render'
import { DeliverModal, IntakeModal } from './inventory'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const stock = stockByReference(seed)
const withStock = seed.catalogs.references.find((r) => r.active && (stock.get(r.id) ?? 0) > 1)!
const noop = () => undefined

describe('IntakeModal (ingreso con factura)', () => {
  it('registra un ingreso con proveedor y número de factura, sin ubicación ni precios', async () => {
    const { user } = renderScreen(<IntakeModal open onClose={noop} initialRef={withStock.id} />)

    expect(await screen.findByText('Registrar ingreso de discos nuevos')).toBeInTheDocument()
    expect(screen.queryByText(/ubicaci[oó]n/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/precio/i)).not.toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('Ej.: MASTERDENT 5317'), 'PRUEBA-0001')
    await user.type(document.querySelector('input[list="inv-suppliers"]')!, 'Proveedor de prueba')
    await user.click(screen.getByRole('button', { name: 'Sumar' })) // 2 discos
    await user.click(screen.getByRole('button', { name: /registrar 2 discos/i }))

    expect(await screen.findByText('Ingreso registrado: 2 discos')).toBeInTheDocument()
  })

  it('no deja repetir una factura ya registrada', async () => {
    const { user } = renderScreen(<IntakeModal open onClose={noop} initialRef={withStock.id} />)
    const save = async () => {
      const number = screen.getByPlaceholderText('Ej.: MASTERDENT 5317')
      await user.clear(number)
      await user.type(number, 'PRUEBA-0002')
      await user.click(screen.getByRole('button', { name: /registrar 1 disco/i }))
    }
    await screen.findByText('Registrar ingreso de discos nuevos')
    await save()
    await screen.findByText('Ingreso registrado: 1 disco')
    await save()

    expect(await screen.findByText(/La factura PRUEBA-0002 ya está registrada/)).toBeInTheDocument()
  })

  it('sin referencia seleccionada avisa y no registra', async () => {
    const { user } = renderScreen(<IntakeModal open onClose={noop} />)
    await screen.findByText('Registrar ingreso de discos nuevos')
    await user.click(screen.getByRole('button', { name: /registrar 1 disco/i }))
    expect(await screen.findByText('Selecciona la referencia de cada fila.')).toBeInTheDocument()
  })
})

describe('DeliverModal (entrega a Edgar)', () => {
  it('Camila asigna un número sugerido y entrega: baja el disponible en uno', async () => {
    const before = stock.get(withStock.id)!
    const { user } = renderScreen(<DeliverModal open onClose={noop} initialRef={withStock.id} />)

    expect(await screen.findByText('Entregar disco')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirmar entrega/i }))

    expect(await screen.findByText(new RegExp(`Quedan ${before - 1} disponibles`))).toBeInTheDocument()
  })

  it('el número de un disco ya asignado bloquea la entrega', async () => {
    const taken = seed.discs.find((d) => d.number && /^#?\d+$/.test(d.number))!.number!.replace('#', '')
    const { user } = renderScreen(<DeliverModal open onClose={noop} initialRef={withStock.id} />)
    await screen.findByText('Entregar disco')

    const numberInput = screen.getByLabelText('Número del disco 1')
    await user.clear(numberInput)
    await user.type(numberInput, taken)

    expect(screen.getByRole('button', { name: /confirmar entrega/i })).toBeDisabled()
    expect(screen.getByText(/ya está asignado|no se reutilizan/i)).toBeInTheDocument()
  })

  it('una referencia agotada no se puede entregar', async () => {
    const empty = seed.catalogs.references.find((r) => (stock.get(r.id) ?? 0) === 0 && r.active)
    expect(empty).toBeDefined() // la semilla trae al menos una referencia activa agotada
    renderScreen(<DeliverModal open onClose={noop} initialRef={empty!.id} />)
    expect(await screen.findByText('Referencia agotada')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /confirmar entrega/i })).toBeDisabled()
  })
})
