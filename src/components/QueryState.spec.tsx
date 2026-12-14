import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../services/api/errors'
import { QueryState, errorMessage } from './QueryState'

const base = { data: undefined, error: null, isPending: false, isError: false, isFetching: false, refetch: vi.fn() }

describe('QueryState', () => {
  it('mientras carga muestra el aviso de carga y no el contenido', () => {
    render(
      <QueryState query={{ ...base, isPending: true }} loadingLabel="Cargando existencias…">
        {() => <p>contenido</p>}
      </QueryState>,
    )
    expect(screen.getByText('Cargando existencias…')).toBeInTheDocument()
    expect(screen.queryByText('contenido')).not.toBeInTheDocument()
  })

  it('con un error muestra el mensaje en español y permite reintentar', async () => {
    const refetch = vi.fn()
    render(
      <QueryState query={{ ...base, isError: true, error: new ApiError(403, 'FORBIDDEN', 'No tienes permiso para hacer esto.'), refetch }}>
        {() => <p>contenido</p>}
      </QueryState>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto.')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('una lista vacía muestra el estado vacío, no una tabla vacía', () => {
    render(
      <QueryState query={{ ...base, data: [] as string[] }} emptyTitle="Aún no hay referencias" emptyBody="Registra un ingreso.">
        {() => <p>contenido</p>}
      </QueryState>,
    )
    expect(screen.getByText('Aún no hay referencias')).toBeInTheDocument()
    expect(screen.queryByText('contenido')).not.toBeInTheDocument()
  })

  it('con datos los entrega a quien los dibuja', () => {
    render(<QueryState query={{ ...base, data: ['a', 'b'] }}>{(rows) => <p>{rows.length} filas</p>}</QueryState>)
    expect(screen.getByText('2 filas')).toBeInTheDocument()
  })

  it('si falla una actualización conserva los últimos datos y lo avisa', () => {
    render(
      <QueryState query={{ ...base, data: ['a'], isError: true, error: new ApiError(0, 'NETWORK_ERROR', 'No hay conexión con el servidor.') }}>
        {(rows) => <p>{rows.length} filas</p>}
      </QueryState>,
    )
    expect(screen.getByText('1 filas')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('se muestran los últimos datos')
  })

  it('isEmpty personalizado decide cuándo no hay nada que mostrar', () => {
    render(
      <QueryState query={{ ...base, data: { total: 0 } }} isEmpty={(d) => d.total === 0} emptyTitle="Nada">
        {() => <p>contenido</p>}
      </QueryState>,
    )
    expect(screen.getByText('Nada')).toBeInTheDocument()
  })
})

describe('errorMessage', () => {
  it('usa el mensaje del ApiError y uno genérico para otros errores', () => {
    expect(errorMessage(new ApiError(409, 'X', 'Choca.'))).toBe('Choca.')
    expect(errorMessage(new Error('boom'))).toBe('No se pudo cargar la información. Intenta de nuevo.')
  })
})
