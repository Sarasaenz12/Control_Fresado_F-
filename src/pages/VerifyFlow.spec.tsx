import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { VerifyFlow } from './VerifyFlow'
import { isMillable, validQty } from '../domain/rules'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
/** Una orden con un procedimiento fresable autorizado, aún sin fresados válidos, y un disco en uso para usarlo. */
const order = seed.orders.find((o) => o.lines.some((l) => isMillable(seed, l) && l.authorized > 0 && validQty(seed, l) === 0))!
const line = order.lines.find((l) => isMillable(seed, l) && l.authorized > 0 && validQty(seed, l) === 0)!
const disc = seed.discs.find((d) => d.status === 'en_uso' && d.number)!

describe('VerifyFlow', () => {
  it('la semilla trae una orden y un disco para probar', () => {
    expect(order).toBeDefined()
    expect(disc).toBeDefined()
  })

  it('verifica un fresado: elegir disco, ver el resumen, confirmar y registrar', async () => {
    window.location.hash = `#/ordenes/${order.id}/verificar?linea=${line.id}`
    const { user } = renderScreen(<VerifyFlow orderId={order.id} lineId={line.id} />)

    const input = await screen.findByLabelText('Número de disco')
    await user.type(input, disc.number!)

    // La cantidad propuesta es lo autorizado que falta, y el cálculo lo muestra antes de guardar
    expect(screen.getByText('Resultado: verificación completa')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /ver resumen/i }))

    expect(await screen.findByText('Resumen de la verificación')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirmar registro/i }))
    await user.click(await screen.findByRole('button', { name: /guardar verificación/i }))

    expect(await screen.findByText('Verificación registrada')).toBeInTheDocument()
  })

  it('con unidades distintas a las autorizadas avisa de la discrepancia antes de guardar', async () => {
    window.location.hash = `#/ordenes/${order.id}/verificar?linea=${line.id}`
    const { user } = renderScreen(<VerifyFlow orderId={order.id} lineId={line.id} />)

    await user.type(await screen.findByLabelText('Número de disco'), disc.number!)
    await user.click(screen.getByRole('button', { name: 'Sumar' })) // una unidad de más

    expect(screen.getByText(/sobran 1 u\. → se registrará una discrepancia/i)).toBeInTheDocument()
    expect(screen.getByText('Las cantidades no coinciden con las autorizadas.')).toBeInTheDocument()
  })

  it('sin número de disco no deja avanzar', async () => {
    window.location.hash = `#/ordenes/${order.id}/verificar?linea=${line.id}`
    renderScreen(<VerifyFlow orderId={order.id} lineId={line.id} />)
    await screen.findByLabelText('Número de disco')
    expect(screen.getByRole('button', { name: /ver resumen/i })).toBeDisabled()
  })
})

describe('VerifyFlow: otros caminos', () => {
  it('sin orden muestra el selector de órdenes', async () => {
    renderScreen(<VerifyFlow orderId="no-existe" />)
    expect(await screen.findByText('Selecciona una orden para verificar')).toBeInTheDocument()
  })

  it('elige el procedimiento, lo cambia y lo deja pendiente', async () => {
    const { user } = renderScreen(<VerifyFlow orderId={order.id} />)
    expect(await screen.findByText('Selecciona el procedimiento que deseas verificar')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button').find((b) => b.textContent?.includes('Autorizadas'))!)
    expect(location.hash).toContain('/verificar?linea=')
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))
    expect(screen.getByText('Selecciona el procedimiento que deseas verificar')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button').find((b) => b.textContent?.includes('Autorizadas'))!)
    await user.click(screen.getByRole('button', { name: 'Aún no fresado' }))
    expect(screen.getByText('Resultado: sigue pendiente')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mantener pendiente' }))
    expect(await screen.findByText('Procedimiento sigue pendiente')).toBeInTheDocument()
  })

  it('desde el resumen vuelve atrás y, con discrepancia, la anuncia al confirmar', async () => {
    const { user } = renderScreen(<VerifyFlow orderId={order.id} lineId={line.id} />)
    await user.type(await screen.findByLabelText('Número de disco'), disc.number!)
    await user.click(screen.getByRole('button', { name: 'Sumar' }))
    await user.click(screen.getByRole('button', { name: /ver resumen/i }))
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    await user.click(screen.getByRole('button', { name: /ver resumen/i }))
    await user.click(screen.getByRole('button', { name: /confirmar registro/i }))
    expect(await screen.findByText(/generará una discrepancia/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /guardar verificación/i }))
    expect(await screen.findByText('Verificación registrada con discrepancia')).toBeInTheDocument()
  })
})
