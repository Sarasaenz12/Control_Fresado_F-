import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../../test/render'
import { buildSeed } from '../../data/seed'
import { DiscDetail } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const inUse = seed.discs.find((d) => d.status === 'en_uso' && d.number)!
const retired = seed.discs.find((d) => d.status === 'retirado')!
const available = seed.discs.find((d) => d.status === 'disponible' && d.reference)!
const withReprocess = seed.discs.find((d) => seed.reprocesses.some((r) => r.discId === d.id && !r.voided))!

describe('DiscDetail (ficha)', () => {
  it('un disco en uso ofrece devolución, corregir número y editar', async () => {
    renderScreen(<DiscDetail id={inUse.id} />)
    expect(await screen.findByText('Ciclo de vida del disco')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Registrar devolución' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Corregir número' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar características' })).toBeInTheDocument()
    expect(screen.getByText('Historial completo de trabajos')).toBeInTheDocument()
  })

  it('un disco retirado avisa que no admite trabajos nuevos y no ofrece devolución', async () => {
    renderScreen(<DiscDetail id={retired.id} />)
    expect(await screen.findByText(/no admite trabajos nuevos/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar devolución' })).not.toBeInTheDocument()
  })

  it('un disco disponible con referencia ofrece entregar esa referencia', async () => {
    renderScreen(<DiscDetail id={available.id} />)
    expect(await screen.findByRole('button', { name: 'Entregar esta referencia' })).toBeInTheDocument()
  })

  it('un disco con reprocesos lista los reprocesos asociados', async () => {
    renderScreen(<DiscDetail id={withReprocess.id} />)
    expect(await screen.findByText('Reprocesos asociados')).toBeInTheDocument()
  })

  it('un disco inexistente ofrece volver a la lista', async () => {
    renderScreen(<DiscDetail id="no-existe" />)
    expect(await screen.findByText('El disco no-existe no existe')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver a discos' })).toBeInTheDocument()
  })

  it('editar características pide el motivo y guarda el cambio', async () => {
    const { user } = renderScreen(<DiscDetail id={inUse.id} />)
    await user.click(await screen.findByRole('button', { name: 'Editar características' }))
    await user.type(await screen.findByDisplayValue(inUse.notes ?? ''), ' nota')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Confirmar cambios del disco')).toBeInTheDocument()
  })
})
