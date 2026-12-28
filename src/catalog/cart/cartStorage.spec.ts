// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_CART, newLine } from '../domain/cart'
import { EMPTY_ANSWERS } from '../domain/questions'
import { createFileBox, loadCart, saveCart } from './cartStorage'

// La base de datos del navegador no existe aquí: un mapa con las mismas operaciones.
const saved = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  createStore: vi.fn(),
  entries: async () => [...saved],
  set: async (id: string, file: unknown) => void saved.set(id, file),
  del: async (id: string) => void saved.delete(id),
  clear: async () => saved.clear(),
}))

beforeEach(() => {
  localStorage.clear()
  saved.clear()
  vi.restoreAllMocks()
})

describe('el carrito guardado en el aparato', () => {
  it('vuelve como se guardó', () => {
    const cart = { ...EMPTY_CART, owner: 'doctora@prueba.test', lines: [newLine('1', 'corona')] }
    saveCart(cart)
    expect(loadCart()).toEqual(cart)
  })

  it('los datos del paciente nunca se guardan en el aparato', () => {
    const details = { ...EMPTY_CART.details, patientName: 'Paciente Demo', patientId: '123', patientConsent: true, observations: 'Ajustar' }
    saveCart({ ...EMPTY_CART, details })
    expect(localStorage.getItem('vantia-carrito')).not.toMatch(/Paciente|123/)
    expect(loadCart().details).toEqual({ ...EMPTY_CART.details, observations: 'Ajustar' })
  })

  it('sin carrito, o con uno dañado, empieza vacío', () => {
    expect(loadCart()).toEqual(EMPTY_CART)
    localStorage.setItem('vantia-carrito', '{dañado')
    expect(loadCart()).toEqual(EMPTY_CART)
  })

  it('una pregunta que no existía al guardarlo queda sin responder', () => {
    localStorage.setItem('vantia-carrito', JSON.stringify({ lines: [{ ...newLine('1', 'corona'), answers: { teeth: [11] } }] }))
    expect(loadCart().lines[0]!.answers).toEqual({ ...EMPTY_ANSWERS, teeth: [11] })
  })

  it('si el navegador no deja guardar, la página sigue', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('sin espacio', 'QuotaExceededError')
    })
    expect(() => saveCart(EMPTY_CART)).not.toThrow()
  })
})

describe('los archivos del caso', () => {
  it('se guardan, vuelven en el orden en que se subieron, y se quitan', async () => {
    const box = createFileBox()
    const [upper, lower] = [new File(['a'], 'superior.stl'), new File(['b'], 'inferior.stl')]
    await box.save({ id: '2', file: lower })
    await box.save({ id: '1', file: upper })
    expect(await box.load()).toEqual([
      { id: '1', file: upper },
      { id: '2', file: lower },
    ])
    await box.remove('1')
    expect((await box.load()).map((i) => i.id)).toEqual(['2'])
    await box.clear()
    expect(await box.load()).toEqual([])
  })
})
