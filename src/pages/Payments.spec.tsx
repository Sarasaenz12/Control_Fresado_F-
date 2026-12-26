import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../test/render'
import { PaymentsPage } from './Payments'

const source = vi.hoisted(() => ({ USE_API: false }))
vi.mock('../services/dataSource', () => source)
vi.mock('../components/payments-api', () => ({ PaymentsFromApi: () => <p>Lista de pagos</p> }))

afterEach(() => {
  source.USE_API = false
})

describe('página Pagos', () => {
  it('sin servidor explica que no está disponible', () => {
    renderWithQueries(<PaymentsPage />)
    expect(screen.getByText(/Disponible al conectar la app con el servidor/)).toBeInTheDocument()
  })

  it('con servidor muestra la lista', () => {
    source.USE_API = true
    renderWithQueries(<PaymentsPage />)
    expect(screen.getByRole('heading', { name: 'Pagos' })).toBeInTheDocument()
    expect(screen.getByText('Lista de pagos')).toBeInTheDocument()
  })
})
