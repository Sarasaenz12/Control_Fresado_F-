import { expect, it } from 'vitest'
import { fillsFrame, priceLabel } from './products'

it('el precio va en pesos, «A cotizar» si no es fijo y nada si no ha entrado', () => {
  expect(priceLabel({ price: 255000 })).toBe('255.000 COP')
  expect(priceLabel({ price: 1500000 })).toBe('1.500.000 COP')
  expect(priceLabel({ price: null })).toBe('A cotizar')
  expect(priceLabel({})).toBeNull()
})

it('solo una foto casi 4:3 llena el recuadro; las demás se ven completas', () => {
  expect(fillsFrame(1000, 750)).toBe(true)
  expect(fillsFrame(1000, 667)).toBe(true)
  expect(fillsFrame(1000, 655)).toBe(false)
  expect(fillsFrame(750, 1000)).toBe(false)
  expect(fillsFrame(0, 0)).toBe(false)
})
