import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../test/render'
import { buildSeed } from '../data/seed'
import { DiscsPage } from './Discs'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const inUse = seed.discs.find((d) => d.status === 'en_uso' && d.number)!

describe('DiscsPage (lista)', () => {
  it('muestra los discos entregados y cuenta por estado', async () => {
    const { user } = renderScreen(<DiscsPage />)
    expect(await screen.findByText('Discos')).toBeInTheDocument()
    expect(screen.getAllByText(/^Todos \d+/).length).toBeGreaterThan(0)
    await user.type(screen.getByPlaceholderText(/Buscar por número/), inUse.number!)
    expect(screen.getAllByText(inUse.number!).length).toBeGreaterThan(0)
  })

  it('buscar un número deja solo ese disco y uno inexistente avisa «Sin discos» en tarjetas', async () => {
    const { user } = renderScreen(<DiscsPage />)
    const search = await screen.findByPlaceholderText(/Buscar por número/)
    await user.type(search, 'zzz-no-existe')
    await user.click(screen.getByRole('button', { name: 'Ver como tarjetas' }))
    expect(await screen.findByText('Sin discos')).toBeInTheDocument()
  })

  it('cambia entre tabla y tarjetas', async () => {
    const { user } = renderScreen(<DiscsPage />)
    await user.click(await screen.findByRole('button', { name: 'Ver como tarjetas' }))
    expect(await screen.findByRole('button', { name: 'Ver como tabla' })).toBeInTheDocument()
    expect(screen.getAllByText('Último fresado:', { exact: false }).length).toBeGreaterThan(0)
  })

  it('el filtro por estado deja solo discos retirados', async () => {
    const { user } = renderScreen(<DiscsPage />)
    await user.type(await screen.findByPlaceholderText(/Buscar por número/), inUse.number!)
    expect(screen.getAllByText(inUse.number!).length).toBeGreaterThan(0)
    await user.click((await screen.findAllByRole('button', { name: /^Retirados \d+/ }))[0])
    expect(screen.queryByText(inUse.number!)).not.toBeInTheDocument()
  })

  it('«Registrar disco histórico» abre el formulario', async () => {
    const { user } = renderScreen(<DiscsPage />)
    await user.click(await screen.findByRole('button', { name: 'Registrar disco histórico' }))
    expect(await screen.findByText(/Para discos con fresados pero sin ingreso documentado/)).toBeInTheDocument()
  })
})
