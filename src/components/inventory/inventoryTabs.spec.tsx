import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { buildSeed } from '../../data/seed'
import { filterStockLevels } from '../../domain/inventoryReports'
import { renderScreen } from '../../test/render'
import { ActiveFilterChips, FiltersButton } from '../ActiveFilters'
import { InUseTab, InvoicesTab, RetiredTab, StockTab, stockFilterOptions } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const levels = filterStockLevels(seed, {})
const inUse = seed.discs.filter((d) => d.status === 'en_uso')
const retired = seed.discs.filter((d) => d.status === 'retirado' || d.status === 'eliminado')

describe('StockTab', () => {
  it('lista referencias, filtra por estado y ofrece ingreso y entrega', async () => {
    const onIntake = vi.fn()
    const onDeliver = vi.fn()
    const setFilter = vi.fn()
    const { user } = renderScreen(<StockTab levels={levels} q="" filter="todas" setFilter={setFilter} onDeliver={onDeliver} onIntake={onIntake} />)
    expect((await screen.findAllByText(/discos disponibles en \d+ referencias/)).length).toBe(1)
    await user.click(screen.getAllByRole('button', { name: 'Ingreso' })[0])
    expect(onIntake).toHaveBeenCalled()
    const deliver = screen.getAllByRole('button', { name: 'Entregar' }).find((b) => !b.hasAttribute('disabled'))!
    await user.click(deliver)
    expect(onDeliver).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /^Necesitan reposición/ }))
    expect(setFilter).toHaveBeenCalledWith('reponer')
  })

  it('una búsqueda sin coincidencias lo dice', async () => {
    renderScreen(<StockTab levels={levels} q="zzz" filter="todas" setFilter={vi.fn()} onDeliver={vi.fn()} onIntake={vi.fn()} />)
    expect(await screen.findByText('Ninguna referencia coincide con «zzz».')).toBeInTheDocument()
  })

  it('stockFilterOptions cuenta las referencias de cada estado', () => {
    const opts = stockFilterOptions(levels)
    expect(opts.map((o) => o.value)).toEqual(['todas', 'reponer', 'disponible', 'bajo', 'agotado'])
    expect(opts[0].label).toBe(`Todas (${levels.length})`)
  })
})

describe('InUseTab', () => {
  it('muestra los discos en uso y sus acciones', async () => {
    const onAssign = vi.fn()
    const onReturn = vi.fn()
    const { user } = renderScreen(<InUseTab rows={inUse} onAssign={onAssign} onReturn={onReturn} />)
    expect(await screen.findByText(new RegExp(`^${inUse.length} discos en utilización`))).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Devolución' })[0])
    expect(onReturn).toHaveBeenCalled()
    await user.click(screen.getAllByRole('button', { name: /(Corregir|Asignar) número/ })[0])
    expect(onAssign).toHaveBeenCalled()
  })

  it('avisa los discos sin número', async () => {
    renderScreen(<InUseTab rows={[{ ...inUse[0], number: undefined }]} onAssign={vi.fn()} onReturn={vi.fn()} />)
    expect(await screen.findByText(/1 registro\(s\) anterior\(es\) sin número/)).toBeInTheDocument()
  })

  it('sin discos muestra el vacío', async () => {
    renderScreen(<InUseTab rows={[]} onAssign={vi.fn()} onReturn={vi.fn()} />)
    expect(await screen.findByText('No hay discos en utilización con estos filtros.')).toBeInTheDocument()
  })
})

describe('RetiredTab', () => {
  it('lista los retirados con su aviso', async () => {
    renderScreen(<RetiredTab rows={retired} />)
    expect(await screen.findByText(new RegExp(`^${retired.length} discos retirados`))).toBeInTheDocument()
  })

  it('sin discos muestra el vacío', async () => {
    renderScreen(<RetiredTab rows={[]} />)
    expect(await screen.findByText('No hay discos retirados con estos filtros.')).toBeInTheDocument()
  })
})

describe('InvoicesTab', () => {
  it('lista las facturas y despliega sus discos', async () => {
    const { user } = renderScreen(<InvoicesTab f={{}} />)
    expect(await screen.findByText(/factura\(s\) de compra en el periodo/)).toBeInTheDocument()
    const first = screen.getAllByRole('button', { expanded: false })[0]
    await user.click(first)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    await user.click(first)
    expect(first).toHaveAttribute('aria-expanded', 'false')
  })

  it('sin facturas en el periodo lo dice', async () => {
    renderScreen(<InvoicesTab f={{ from: '2999-01-01' }} />)
    expect(await screen.findByText('Sin facturas en el periodo')).toBeInTheDocument()
  })
})

describe('Filtros activos', () => {
  it('el botón cuenta los activos y las etiquetas se quitan una a una o todas', async () => {
    const onToggle = vi.fn()
    const onRemove = vi.fn()
    const onClear = vi.fn()
    const { rerender } = render(
      <>
        <FiltersButton open={false} onToggle={onToggle} count={2} />
        <ActiveFilterChips
          items={[
            ['material', 'Material', 'Zirconio'],
            ['color', 'Color', 'A2'],
          ]}
          onRemove={onRemove}
          onClear={onClear}
        />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: /Filtros/ }))
    expect(onToggle).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Color: A2/ }))
    expect(onRemove).toHaveBeenCalledWith('color')
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(onClear).toHaveBeenCalled()
    rerender(<ActiveFilterChips items={[]} onRemove={onRemove} onClear={onClear} />)
    expect(screen.queryByRole('button', { name: 'Limpiar' })).not.toBeInTheDocument()
  })
})
