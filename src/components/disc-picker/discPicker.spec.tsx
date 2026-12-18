import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { useState } from 'react'
import { buildSeed } from '../../data/seed'
import type { AppState } from '../../models/types'
import { renderScreen } from '../../test/render'
import { DiscPicker, QuickDiscForm } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios (o el estado que fije la prueba) y no guarda nada.
const saved: { state: AppState | null } = { state: null }
vi.mock('../../services/storage', () => ({
  loadState: async () => saved.state,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const inUse = seed.discs.find((d) => d.status === 'en_uso' && d.number)!
const available = seed.discs.find((d) => d.status === 'disponible' && d.number)
const ref = seed.catalogs.references.find((r) => r.active)!

/** El selector con su valor, como lo usan los formularios. */
function Picker({ material }: { material?: string }) {
  const [v, setV] = useState('')
  return (
    <>
      <DiscPicker value={v} onChange={setV} material={material} />
      <output>{v || 'vacío'}</output>
    </>
  )
}

describe('DiscPicker', () => {
  it('elige un disco de la lista y muestra sus características', async () => {
    saved.state = null
    const { user } = renderScreen(<Picker material={inUse.material} />)
    const input = await screen.findByLabelText('Número de disco')
    await user.click(input)
    await user.click(screen.getAllByRole('option')[0])
    expect(screen.getByRole('status')).not.toHaveTextContent('vacío')
  })

  it('al teclear un número existente lo selecciona; Enter lo confirma', async () => {
    saved.state = null
    const { user } = renderScreen(<Picker />)
    await user.type(await screen.findByLabelText('Número de disco'), inUse.number!.replace('#', ''))
    expect(screen.getByRole('status')).toHaveTextContent(inUse.id)
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('un disco disponible no se puede usar todavía', async () => {
    if (!available) return
    saved.state = null
    const { user } = renderScreen(<Picker />)
    await user.type(await screen.findByLabelText('Número de disco'), available.number!.replace('#', ''))
    await user.keyboard('{Enter}')
    expect(screen.getByText(/sigue en el inventario disponible/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('vacío')
  })

  it('un número nuevo se asigna a un disco entregado sin número', async () => {
    const st = buildSeed()
    st.discs = [...st.discs, { ...inUse, id: 'SIN-NUM', number: undefined }]
    saved.state = st
    const { user } = renderScreen(<Picker />)
    await user.type(await screen.findByLabelText('Número de disco'), '987')
    await user.click(screen.getByRole('button', { name: /^Asignar «#?987» a un disco entregado sin número/ }))
    await user.click(screen.getAllByRole('radio').at(-1)!)
    await user.click(screen.getByRole('button', { name: 'Asignar número' }))
    expect(await screen.findByText(/Número #?987 asignado/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('SIN-NUM')
    saved.state = null
  })

  it('un número nuevo se registra como disco sin ingreso, desde el aviso', async () => {
    saved.state = null
    const { user } = renderScreen(<Picker />)
    const input = await screen.findByLabelText('Número de disco')
    await user.type(input, '9876')
    await user.tab()
    await new Promise((r) => setTimeout(r, 200))
    await user.click(await screen.findByRole('button', { name: 'registrarlo ahora' }))
    expect(screen.getByText('Nuevo disco (ingreso no documentado)')).toBeInTheDocument()
    await user.selectOptions(screen.getAllByRole('combobox')[0], ref.id)
    await user.click(screen.getByRole('button', { name: 'Registrar disco' }))
    expect(await screen.findByText(/^Disco #?9876 registrado$/)).toBeInTheDocument()
    expect(screen.getByRole('status')).not.toHaveTextContent('vacío')
  })

  it('cancelar el registro vuelve al selector', async () => {
    saved.state = null
    const { user } = renderScreen(<Picker />)
    await user.type(await screen.findByLabelText('Número de disco'), '5555')
    await user.click(screen.getByRole('button', { name: /^Registrar «#?5555» como disco sin ingreso documentado/ }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByText('Nuevo disco (ingreso no documentado)')).not.toBeInTheDocument()
  })
})

describe('QuickDiscForm completo', () => {
  it('valida y registra un disco histórico retirado', async () => {
    saved.state = null
    const onCreated = vi.fn()
    const { user } = renderScreen(<QuickDiscForm full onCancel={vi.fn()} onCreated={onCreated} />)
    await user.click(await screen.findByRole('button', { name: 'Registrar disco' }))
    expect(screen.getByText(/^Usa un número entero/)).toBeInTheDocument()
    await user.type(screen.getAllByRole('textbox')[0], '4321')
    const selects = screen.getAllByRole('combobox')
    await user.selectOptions(selects[0], ref.id)
    await user.selectOptions(selects.at(-1)!, 'retirado')
    const [delivered, finished] = document.querySelectorAll<HTMLInputElement>('input[type="date"]')
    await user.type(delivered, '2026-05-10')
    await user.type(finished, '2026-05-01')
    await user.click(screen.getByRole('button', { name: 'Registrar disco' }))
    expect(screen.getByText('No puede ser anterior a la entrega.')).toBeInTheDocument()
    await user.clear(finished)
    await user.type(finished, '2026-06-01')
    await user.type(screen.getByPlaceholderText('Opcional'), 'Histórico')
    await user.click(screen.getByRole('button', { name: 'Registrar disco' }))
    expect(onCreated).toHaveBeenCalled()
  })
})
