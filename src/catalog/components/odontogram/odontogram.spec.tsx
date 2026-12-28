// El dibujo en 3D se simula: aquí se prueba cómo se entiende con los números y con lo elegido.
import { beforeEach, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { createMouthScene } from './mouthScene'
import { ToothPicker } from './ToothPicker'

type Options = Parameters<typeof createMouthScene>[0]
const scene = { select: vi.fn(), hover: vi.fn(), show: vi.fn(), dispose: vi.fn() }
let options: Options
let works: boolean
vi.mock('./mouthScene', () => ({
  createMouthScene: async (o: Options) => {
    options = o
    if (!works) throw new Error('sin 3D')
    return scene
  },
}))
beforeEach(() => {
  works = true
  vi.clearAllMocks()
})

function Picker() {
  const [teeth, setTeeth] = useState([11])
  return <ToothPicker mouth label="Dientes" teeth={teeth} onChange={setTeeth} />
}
const pressed = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map((b) => b.textContent)
    .filter((t) => /^\d+$/.test(t ?? ''))

it('tocar la boca y tocar los números es lo mismo', async () => {
  const { unmount } = render(<Picker />)
  // La boca se baja aparte: puede tardar un poco.
  await screen.findByRole('button', { name: 'Frente' }, { timeout: 5000 })
  await vi.waitFor(() => expect(scene.select).toHaveBeenLastCalledWith([11]))
  act(() => options.onToggle(21))
  expect(pressed()).toEqual(['11', '21'])
  await userEvent.click(screen.getByRole('button', { name: /^48,/ }))
  expect(scene.select).toHaveBeenLastCalledWith([11, 21, 48])
  act(() => options.onHover(48))
  expect(screen.getByText('48 · Tercer molar (cordal) inferior derecho')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'De lado' }))
  expect(scene.show).toHaveBeenLastCalledWith('side')
  await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }))
  expect(pressed()).toEqual([])
  unmount()
  expect(scene.dispose).toHaveBeenCalled()
})

it('si la boca no se puede mostrar, quedan los números', async () => {
  works = false
  render(<Picker />)
  expect(await screen.findByText(/No se pudo mostrar la boca en 3D/, {}, { timeout: 5000 })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^12,/ }))
  expect(pressed()).toEqual(['12', '11'])
})
