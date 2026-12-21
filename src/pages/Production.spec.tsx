import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProductionPage } from './Production'

describe('ProductionPage sin servidor', () => {
  it('explica que el tablero necesita el servidor', () => {
    render(<ProductionPage />)
    expect(screen.getByText('Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api).')).toBeInTheDocument()
  })
})
