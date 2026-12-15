import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { buildSeed } from '../../data/seed'
import { renderScreen } from '../../test/render'
import { DEMO_DOCS } from '../../services/integrations'
import { orderStatus } from '../../domain/rules'
import { NewOrderModal } from './NewOrderModal'
import { OrderForm } from './OrderForm'
import { OrderActions, OrderCard } from './OrderRows'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const noop = () => undefined

describe('OrderForm', () => {
  it('sin datos muestra los errores de cada campo y no envía', async () => {
    const onSubmit = vi.fn()
    const { user } = renderScreen(<OrderForm s={seed} submitLabel="Crear orden" onSubmit={onSubmit} />)
    await user.click(await screen.findByRole('button', { name: 'Crear orden' }))
    expect(await screen.findByText(/5 dígitos/)).toBeInTheDocument()
    expect(screen.getByText('Indica el paciente.')).toBeInTheDocument()
    expect(screen.getByText('Selecciona el cliente o doctor.')).toBeInTheDocument()
    expect(screen.getByText('Selecciona el procedimiento.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('un número de orden existente se rechaza', async () => {
    const { user } = renderScreen(<OrderForm s={seed} submitLabel="Crear orden" onSubmit={noop} />)
    await user.type(await screen.findByPlaceholderText('00042'), seed.orders[0].id)
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    expect(await screen.findByText(/ya existe/)).toBeInTheDocument()
  })

  it('agrega y quita procedimientos', async () => {
    const { user } = renderScreen(<OrderForm s={seed} submitLabel="Crear orden" onSubmit={noop} />)
    await screen.findByText('Procedimientos')
    expect(screen.queryByLabelText('Quitar procedimiento')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /agregar/i }))
    expect(screen.getAllByLabelText('Quitar procedimiento')).toHaveLength(2)
    await user.click(screen.getAllByLabelText('Quitar procedimiento')[0])
    expect(screen.queryByLabelText('Quitar procedimiento')).not.toBeInTheDocument()
  })

  it('con el borrador inicial válido entrega la orden armada', async () => {
    const onSubmit = vi.fn()
    const proc = seed.catalogs.procedures.find((p) => p.active)!
    const { user } = renderScreen(
      <OrderForm
        s={seed}
        submitLabel="Crear orden"
        onSubmit={onSubmit}
        initial={{
          id: '99999',
          patientName: 'Paciente ficticio',
          client: seed.clients[0].id,
          lines: [{ id: 'DL-1', procedure: proc.id, requested: '2', authorized: '2', authStatus: 'autorizado', material: '', teeth: '' }],
        }}
      />,
    )
    await user.click(await screen.findByRole('button', { name: 'Crear orden' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ id: '99999', origin: 'manual', lines: [{ requested: 2, authorized: 2 }] })
  })
})

describe('NewOrderModal', () => {
  it('ofrece las tres formas de registrar una orden', async () => {
    renderScreen(<NewOrderModal open onClose={noop} />)
    expect(await screen.findByText('Sincronizar desde VANTIA')).toBeInTheDocument()
    expect(screen.getByText('Cargar PDF o fotografía')).toBeInTheDocument()
    expect(screen.getByText('Registro manual')).toBeInTheDocument()
  })

  it('el registro manual abre el formulario y se puede volver', async () => {
    const { user } = renderScreen(<NewOrderModal open onClose={noop} />)
    await user.click(await screen.findByText('Registro manual'))
    expect(await screen.findByText('Registro manual de orden')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByText('Selecciona cómo quieres registrar la orden')).toBeInTheDocument()
  })

  it('cargar un documento abre el paso de carga', async () => {
    const { user } = renderScreen(<NewOrderModal open onClose={noop} />)
    await user.click(await screen.findByText('Cargar PDF o fotografía'))
    expect(screen.queryByText('Selecciona cómo quieres registrar la orden')).not.toBeInTheDocument()
  })

  it('un archivo con formato no admitido se rechaza con un aviso', async () => {
    const { user } = renderScreen(<NewOrderModal open onClose={noop} />)
    await user.click(await screen.findByText('Cargar PDF o fotografía'))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'notas.txt', { type: 'text/plain' })] } })
    expect(await screen.findByText('Formato no admitido. Usa PDF, JPG o PNG.')).toBeInTheDocument()
  })

  it('un documento de demostración se procesa y termina en orden creada o en revisión', async () => {
    const { user } = renderScreen(<NewOrderModal open onClose={noop} />)
    await user.click(await screen.findByText('Cargar PDF o fotografía'))
    await user.click(await screen.findByText(DEMO_DOCS[0].label))
    expect(await screen.findByText('Procesando ' + DEMO_DOCS[0].fileName)).toBeInTheDocument()
    expect(await screen.findByText(/creada automáticamente|Enviado a revisión documental/, undefined, { timeout: 4000 })).toBeInTheDocument()
  })
})

describe('OrderRows', () => {
  const pending = seed.orders.find((o) => ['pendiente', 'parcial', 'discrepancias'].includes(orderStatus(seed, o)))!
  const done = seed.orders.find((o) => !['pendiente', 'parcial', 'discrepancias'].includes(orderStatus(seed, o)))

  it('una orden por verificar ofrece «Verificar» y «Abrir»', async () => {
    renderScreen(<OrderActions o={pending} s={seed} />)
    expect(await screen.findByRole('button', { name: 'Verificar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeInTheDocument()
  })

  it('una orden ya completa solo ofrece «Abrir»', async () => {
    if (!done) return
    renderScreen(<OrderActions o={done} s={seed} />)
    expect(await screen.findByRole('button', { name: 'Abrir' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Verificar' })).not.toBeInTheDocument()
  })

  it('la tarjeta móvil muestra el número de orden', async () => {
    renderScreen(<OrderCard o={pending} s={seed} />)
    expect(await screen.findByText(new RegExp(pending.id))).toBeInTheDocument()
  })
})
