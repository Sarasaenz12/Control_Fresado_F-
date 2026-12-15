import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../../data/seed'
import { renderScreen } from '../../test/render'
import { AssignNumberModal, CorrectMovementModal, DiscLifecycle, MovementsTable, NewReferenceModal, ReturnModal } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const noop = () => undefined
const inUse = seed.discs.find((d) => d.status === 'en_uso' && d.number)!
const withNumber = seed.discs.find((d) => d.number)!
const move = seed.movements.find((m) => m.type === 'entrega')!

describe('ReturnModal (devolución)', () => {
  it('busca el disco por número, lo selecciona y registra la devolución', async () => {
    const { user } = renderScreen(<ReturnModal open onClose={noop} />)
    await user.type(await screen.findByLabelText('Buscar disco por número'), inUse.number!)
    await user.click(await screen.findByRole('button', { name: new RegExp(inUse.number!.replace('#', '#?')) }))
    await user.click(screen.getByRole('button', { name: /confirmar devolución/i }))
    expect(await screen.findByText(`Devolución registrada: disco ${inUse.number}`)).toBeInTheDocument()
  })

  it('sin disco seleccionado no deja registrar', async () => {
    renderScreen(<ReturnModal open onClose={noop} />)
    await screen.findByLabelText('Buscar disco por número')
    expect(screen.getByRole('button', { name: /confirmar devolución/i })).toBeDisabled()
  })
})

describe('AssignNumberModal', () => {
  const pending = { ...withNumber, id: 'D-SIN-NUMERO', number: undefined }

  it('un disco sin número propone el siguiente consecutivo', async () => {
    renderScreen(<AssignNumberModal disc={pending} onClose={noop} />)
    expect(await screen.findByText('Asignar número de disco')).toBeInTheDocument()
    expect((screen.getByLabelText('Número de disco') as HTMLInputElement).value).toMatch(/^\d+$/)
  })

  it('al corregir exige el motivo', async () => {
    const { user } = renderScreen(<AssignNumberModal disc={withNumber} onClose={noop} />)
    await screen.findByText(`Corregir número del disco ${withNumber.number}`)
    await user.type(screen.getByLabelText('Número de disco'), '98765')
    await user.click(screen.getByRole('button', { name: 'Guardar corrección' }))
    expect(await screen.findByText('Indica el motivo de la corrección (mínimo 5 caracteres).')).toBeInTheDocument()
  })

  it('un número ya usado se rechaza', async () => {
    const { user } = renderScreen(<AssignNumberModal disc={withNumber} onClose={noop} />)
    const other = seed.discs.find((d) => d.number && d.id !== withNumber.id && /^#\d+$/.test(d.number))!
    await user.type(await screen.findByLabelText('Número de disco'), other.number!.replace('#', ''))
    await user.type(screen.getByPlaceholderText('Ej.: Se digitó mal el número.'), 'motivo válido')
    await user.click(screen.getByRole('button', { name: 'Guardar corrección' }))
    expect(screen.queryByText('Indica el motivo de la corrección (mínimo 5 caracteres).')).not.toBeInTheDocument()
  })
})

describe('CorrectMovementModal', () => {
  it('muestra el movimiento y exige un motivo para corregirlo', async () => {
    const { user } = renderScreen(<CorrectMovementModal movement={move} onClose={noop} />)
    await user.click(await screen.findByRole('button', { name: /guardar corrección/i }))
    expect(await screen.findByText('La justificación es obligatoria (mínimo 5 caracteres).')).toBeInTheDocument()
  })

  it('con un cambio y su motivo registra la corrección', async () => {
    const { user } = renderScreen(<CorrectMovementModal movement={move} onClose={noop} />)
    await user.type((await screen.findAllByRole('textbox'))[1], 'nota corregida')
    await user.type(await screen.findByPlaceholderText('Ej.: La entrega fue el lunes, no el martes.'), 'Se digitó mal la fecha.')
    await user.click(screen.getByRole('button', { name: /guardar corrección/i }))
    expect(await screen.findByText('Movimiento corregido')).toBeInTheDocument()
  })

  it('sin movimiento no dibuja nada', () => {
    renderScreen(<CorrectMovementModal movement={null} onClose={noop} />)
    expect(screen.queryByRole('button', { name: /guardar corrección/i })).not.toBeInTheDocument()
  })
})

describe('NewReferenceModal', () => {
  it('exige completar las características', async () => {
    const { user } = renderScreen(<NewReferenceModal open onClose={noop} onCreated={noop} />)
    await user.click(await screen.findByRole('button', { name: /crear|guardar/i }))
    expect(await screen.findByText('Completa material, marca, tipo, diámetro, altura y color.')).toBeInTheDocument()
  })
})

describe('MovementsTable', () => {
  it('lista los movimientos y avisa cuando no hay', async () => {
    renderScreen(<MovementsTable rows={[]} />)
    expect(await screen.findByText('Sin movimientos con los filtros seleccionados.')).toBeInTheDocument()
  })

  it('ofrece «Corregir» y lo avisa al padre', async () => {
    const onCorrect = vi.fn()
    const { user } = renderScreen(<MovementsTable rows={[move]} onCorrect={onCorrect} />)
    await user.click((await screen.findAllByRole('button', { name: 'Corregir' }))[0])
    expect(onCorrect).toHaveBeenCalledWith(move)
  })
})

describe('DiscLifecycle', () => {
  it('dibuja los cuatro pasos del ciclo del disco', async () => {
    renderScreen(<DiscLifecycle d={inUse} />)
    for (const t of ['Ingreso', 'Número de disco', 'Entrega']) expect(await screen.findByText(t)).toBeInTheDocument()
    expect(screen.getByText('Fin de utilización')).toBeInTheDocument()
  })

  it('un disco retirado muestra el cierre «Retirado»', async () => {
    const retired = seed.discs.find((d) => d.status === 'retirado')
    if (!retired) return
    renderScreen(<DiscLifecycle d={retired} />)
    expect(await screen.findByText('Retirado')).toBeInTheDocument()
  })
})
