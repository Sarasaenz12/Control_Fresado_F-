import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { buildSeed } from '../../data/seed'
import { validQty } from '../../domain/rules'
import { discrepancyLines } from '../../domain/corrections'
import { renderScreen } from '../../test/render'
import { CorrectRecordModal, EditLineModal, ManualDiscrepancyModal, MillingAuthBadge, ReprocessModal, Timeline } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const record = seed.records.find((r) => !r.voided && seed.discs.find((d) => d.id === r.discId)?.status === 'en_uso')!
const repOrder = seed.orders.find((o) => o.lines.some((l) => validQty(seed, l) > 0))!
const repLine = repOrder.lines.find((l) => validQty(seed, l) > 0)!
const discOrder = seed.orders.find((o) => discrepancyLines(seed, o).length)!
const lineOrder = seed.orders.find((o) => o.lines.some((l) => l.authStatus === 'autorizado' && l.authorized >= 1 && l.authorized <= l.requested))!
const line = lineOrder.lines.find((l) => l.authStatus === 'autorizado' && l.authorized >= 1 && l.authorized <= l.requested)!
const noop = () => undefined

describe('CorrectRecordModal', () => {
  it('sin cambios no guarda; con cambio y motivo corrige', async () => {
    const onClose = vi.fn()
    const { user } = renderScreen(<CorrectRecordModal record={record} onClose={onClose} />)
    await user.click(await screen.findByRole('button', { name: 'Guardar corrección' }))
    expect(screen.getByText('No hay cambios para guardar.')).toBeInTheDocument()
    const qty = screen.getByRole('spinbutton')
    await user.clear(qty)
    await user.type(qty, String(record.qty + 1))
    await user.type(screen.getByPlaceholderText(/Se digitó ZR-00125/), 'Cantidad mal digitada')
    await user.click(screen.getByRole('button', { name: 'Guardar corrección' }))
    expect(await screen.findByText('Registro corregido')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })

  it('sin registro no dibuja nada', () => {
    const { container } = renderScreen(<CorrectRecordModal record={null} onClose={noop} />)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})

describe('MillingAuthBadge', () => {
  it('muestra autorizado, no autorizado o sin indicar', () => {
    const r = seed.reprocesses[0]
    const { rerender } = render(<MillingAuthBadge r={{ ...r, millingAuthorized: true }} />)
    expect(screen.getByText('Fresado autorizado')).toBeInTheDocument()
    rerender(<MillingAuthBadge r={{ ...r, millingAuthorized: false }} />)
    expect(screen.getByText('No autorizado')).toBeInTheDocument()
    rerender(<MillingAuthBadge r={{ ...r, millingAuthorized: undefined }} />)
    expect(screen.getByText('Autorización sin indicar')).toBeInTheDocument()
  })
})

describe('ReprocessModal', () => {
  it('sin datos marca lo que falta', async () => {
    const { user } = renderScreen(<ReprocessModal open onClose={noop} />)
    await user.click(await screen.findByRole('button', { name: 'Registrar reproceso' }))
    expect(screen.getByText('Selecciona una orden con fresados registrados.')).toBeInTheDocument()
    expect(screen.getByText('Indica si se autorizó el fresado.')).toBeInTheDocument()
  })

  it('con orden y procedimiento ofrece el fresado original y la autorización', async () => {
    const { user } = renderScreen(<ReprocessModal open onClose={noop} orderId={repOrder.id} lineId={repLine.id} />)
    expect(await screen.findByText('Fresado original (disco inicial)')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'No autorizado' }))
    expect(screen.getByRole('radio', { name: 'No autorizado' })).toHaveAttribute('aria-checked', 'true')
    const orig = screen.getAllByRole('button').find((b) => b.textContent?.includes(' u.'))
    if (orig) await user.click(orig)
    await user.selectOptions(
      screen.getAllByRole('combobox').find((c) => c.textContent?.includes('Válido'))!,
      'pendiente',
    )
  })

  it('al editar pide el motivo de la modificación', async () => {
    const edit = seed.reprocesses.find((r) => !r.voided)!
    const { user } = renderScreen(<ReprocessModal open onClose={noop} edit={edit} />)
    expect(await screen.findByText('Editar reproceso')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(screen.getByText('Indica el motivo de la modificación.')).toBeInTheDocument()
  })
})

describe('ManualDiscrepancyModal', () => {
  it('exige procedimiento y descripción, luego registra', async () => {
    const onClose = vi.fn()
    const { user } = renderScreen(<ManualDiscrepancyModal open onClose={onClose} orderId={discOrder.id} />)
    await user.click(await screen.findByRole('button', { name: 'Registrar' }))
    expect(screen.getByText('Selecciona el procedimiento y describe la inconsistencia.')).toBeInTheDocument()
    const [proc, type] = screen.getAllByRole('combobox')
    await user.selectOptions(proc, discrepancyLines(seed, discOrder)[0].id)
    await user.selectOptions(type, 'manual')
    await user.type(screen.getByRole('textbox'), 'El color no coincide')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    expect(await screen.findByText('Discrepancia registrada')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })

  it('una orden inexistente no dibuja nada', () => {
    const { container } = renderScreen(<ManualDiscrepancyModal open onClose={noop} orderId="NO-EXISTE" />)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})

describe('EditLineModal', () => {
  it('valida el motivo y guarda el procedimiento', async () => {
    const onClose = vi.fn()
    const { user } = renderScreen(<EditLineModal orderId={lineOrder.id} line={line} onClose={onClose} />)
    await user.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Indica el motivo de la modificación.')).toBeInTheDocument()
    const [notes, reason] = screen.getAllByRole('textbox')
    await user.type(notes, ' nota')
    await user.type(reason, 'Corrección del doctor')
    await user.selectOptions(screen.getAllByRole('combobox')[1], '')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Procedimiento actualizado')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })

  it('cantidades fuera de rango no se guardan', async () => {
    const { user } = renderScreen(<EditLineModal orderId={lineOrder.id} line={line} onClose={noop} />)
    const [requested] = await screen.findAllByRole('spinbutton')
    await user.clear(requested)
    await user.type(requested, '0')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText(/cantidades no son válidas/)).toBeInTheDocument()
  })

  it('sin procedimiento no dibuja nada', () => {
    const { container } = renderScreen(<EditLineModal orderId="x" line={null} onClose={noop} />)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})

describe('Timeline', () => {
  it('muestra motivo, antes y después, y enlaces a la orden y al disco', () => {
    const disc = seed.discs[0]
    const e = { ...seed.audit[0], id: 'e1', reason: 'Motivo X', before: 'antes', after: 'después', orderId: 'O-1', discId: disc.id }
    renderScreen(<Timeline s={seed} events={[e, { ...seed.audit[0], id: 'e2' }]} showOrder />)
    return screen.findByText('Motivo X').then(() => {
      expect(screen.getByText('antes')).toBeInTheDocument()
      expect(screen.getByText('después')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Orden O-1' })).toBeInTheDocument()
    })
  })
})
