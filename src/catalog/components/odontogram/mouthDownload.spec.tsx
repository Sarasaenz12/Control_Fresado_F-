// La boca en 3D se baja aparte. Con mala señal puede no llegar, y el pedido tiene que poder seguir.
import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToothPicker } from './ToothPicker'

vi.mock('./Mouth', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

it('si la boca no se alcanza a bajar, se eligen los dientes con los números', async () => {
  const onChange = vi.fn()
  render(<ToothPicker mouth label="Dientes" teeth={[]} onChange={onChange} />)
  expect(await screen.findByText(/No se pudo mostrar la boca en 3D/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^12,/ }))
  expect(onChange).toHaveBeenCalledWith([12])
})
