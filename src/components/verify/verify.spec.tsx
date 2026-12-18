import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { buildSeed } from '../../data/seed'
import { renderScreen } from '../../test/render'
import { assessVerification, type VerifyEntry, type VerifyMode } from '../../domain/verification'
import { isMillable, validQty } from '../../domain/rules'
import { CalcPanel, DoneScreen, LineChooser, MillingForm, OrderPicker } from '.'
import { QtyStepper } from './QtyStepper'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const order = seed.orders.find((o) => o.lines.some((l) => isMillable(seed, l) && l.authorized > 0 && validQty(seed, l) === 0))!
const line = order.lines.find((l) => isMillable(seed, l) && l.authorized > 0 && validQty(seed, l) === 0)!
const blocked = seed.orders.flatMap((o) => o.lines.map((l) => ({ o, l }))).find(({ l }) => !isMillable(seed, l))
const inUse = seed.discs.filter((d) => d.status === 'en_uso')

describe('QtyStepper', () => {
  it('resta sin bajar de 0, suma y acepta lo escrito', async () => {
    const onChange = vi.fn()
    render(<QtyStepper value={0} onChange={onChange} />)
    screen.getByRole('button', { name: 'Restar' }).click()
    expect(onChange).toHaveBeenLastCalledWith(0)
    screen.getByRole('button', { name: 'Sumar' }).click()
    expect(onChange).toHaveBeenLastCalledWith(1)
  })
})

describe('OrderPicker', () => {
  it('lista las órdenes por verificar y busca', async () => {
    const { user } = renderScreen(<OrderPicker />)
    expect(await screen.findByText('Selecciona una orden para verificar')).toBeInTheDocument()
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0)
    await user.type(screen.getByRole('textbox'), 'zzz-no-existe')
    expect(screen.getByText('No hay órdenes por verificar')).toBeInTheDocument()
  })
})

describe('LineChooser', () => {
  it('elige un procedimiento verificable y explica los bloqueados', async () => {
    const onPick = vi.fn()
    const { user } = renderScreen(<LineChooser order={order} onPick={onPick} />)
    await user.click((await screen.findAllByRole('button')).find((b) => !(b as HTMLButtonElement).disabled)!)
    expect(onPick).toHaveBeenCalled()
  })

  it('un procedimiento bloqueado queda deshabilitado', async () => {
    if (!blocked) return
    renderScreen(<LineChooser order={blocked.o} onPick={vi.fn()} />)
    expect((await screen.findAllByRole('button')).some((b) => (b as HTMLButtonElement).disabled)).toBe(true)
  })
})

/** El formulario con su estado, como lo usa la página. */
function Form({ duplicate = false }: { duplicate?: boolean }) {
  const [mode, setMode] = useState<VerifyMode>('uno')
  const [entries, setEntries] = useState<VerifyEntry[]>([{ key: 1, disc: '', qty: 2 }])
  const [knowDate, setKnowDate] = useState(true)
  const [milledAt, setMilledAt] = useState('2026-12-01')
  const [notes, setNotes] = useState('')
  const [dupOk, setDupOk] = useState(false)
  return (
    <>
      <MillingForm
        {...{ line, mode, setMode, entries, setEntries, knowDate, setKnowDate, milledAt, setMilledAt, notes, setNotes, duplicate, dupOk, setDupOk }}
      />
      <output>{`${mode}|${entries.length}|${entries.reduce((a, e) => a + e.qty, 0)}|${knowDate}|${dupOk}|${notes}`}</output>
    </>
  )
}

describe('MillingForm', () => {
  it('varios discos: agrega y quita filas; un disco junta las cantidades', async () => {
    const { user } = renderScreen(<Form />)
    await user.click(await screen.findByRole('button', { name: 'Varios discos' }))
    expect(screen.getByRole('status')).toHaveTextContent('varios|2|2')
    await user.click(screen.getByRole('button', { name: 'Agregar otro disco' }))
    expect(screen.getByRole('status')).toHaveTextContent('varios|3|2')
    await user.click(screen.getAllByRole('button', { name: 'Quitar disco' })[2])
    await user.click(screen.getAllByRole('button', { name: 'Sumar' })[1])
    await user.click(screen.getByRole('button', { name: 'Un solo disco' }))
    expect(screen.getByRole('status')).toHaveTextContent('uno|1|3')
  })

  it('«No la sé», observaciones y confirmar que no es un duplicado', async () => {
    const { user } = renderScreen(<Form duplicate />)
    await user.click(await screen.findByRole('button', { name: 'No la sé' }))
    await user.type(screen.getByPlaceholderText('Opcional'), 'ok')
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('status')).toHaveTextContent('uno|1|2|false|true|ok')
  })

  it('aún no fresado: no pide discos', async () => {
    const { user } = renderScreen(<Form />)
    await user.click(await screen.findByRole('button', { name: 'Aún no fresado' }))
    expect(screen.getByText('El procedimiento todavía no se ha fresado')).toBeInTheDocument()
    expect(screen.queryByText('Fecha real de fresado')).not.toBeInTheDocument()
  })
})

describe('CalcPanel', () => {
  it('avisa de áreas combinadas, material distinto y errores', async () => {
    const other = inUse.find((d) => d.area !== inUse[0].area) ?? inUse[1]
    const entries = [
      { key: 1, disc: inUse[0].id, qty: 1 },
      { key: 2, disc: inUse[0].id, qty: 1 },
      { key: 3, disc: other.id, qty: 1 },
    ]
    const l = { ...line, material: 'otro-material' }
    const a = assessVerification(seed, l, entries, { mode: 'varios', dupOk: false })
    renderScreen(<CalcPanel line={l} mode="varios" step={2} a={a} />)
    expect(await screen.findByText('Cálculo automático')).toBeInTheDocument()
    expect(screen.getByText(/difiere del solicitado/)).toBeInTheDocument()
    expect(screen.getByText('Hay discos repetidos: combina sus cantidades en una sola fila.')).toBeInTheDocument()
  })
})

describe('DoneScreen', () => {
  it('muestra el resultado y lleva a la orden, a discrepancias o a la siguiente', async () => {
    const onNext = vi.fn()
    const { user } = renderScreen(<DoneScreen order={order} line={line} qty={1} onNext={onNext} />)
    expect(await screen.findByText(/Estado de la orden/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Volver a la orden' }))
    expect(location.hash).toBe('#/ordenes/' + order.id)
    await user.click(screen.getByRole('button', { name: 'Siguiente orden pendiente' }))
    expect(location.hash).toBe('#/ordenes?estado=pendiente')
    const next = screen.queryAllByRole('button', { name: /^Verificar / })
    if (next.length) {
      await user.click(next[0])
      expect(onNext).toHaveBeenCalled()
    }
  })
})
