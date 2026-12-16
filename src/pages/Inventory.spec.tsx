import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../test/render'
import { InventoryPage } from './Inventory'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

describe('InventoryPage', () => {
  it('arranca en existencias con los indicadores', async () => {
    renderScreen(<InventoryPage />)
    expect(await screen.findByText('Inventario de discos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Disponibles/ })).toBeInTheDocument()
    expect(screen.getByText(/discos disponibles en \d+ referencias/)).toBeInTheDocument()
  })

  it('los indicadores llevan a discos en uso, retirados y por reponer', async () => {
    const { user } = renderScreen(<InventoryPage />)
    await user.click(await screen.findByRole('button', { name: /En utilización/ }))
    expect(screen.getByText(/discos en utilización/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Retirados/ }))
    expect(screen.getByText(/discos retirados\. Conservan su historial/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Por reponer/ }))
    expect(screen.getByText(/discos disponibles en \d+ referencias/)).toBeInTheDocument()
  })

  it('movimientos filtra por periodo', async () => {
    const { user } = renderScreen(<InventoryPage tab="movimientos" />)
    expect(await screen.findByText(/movimientos · /)).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Periodo' }), 'todo')
    expect(screen.getByText(/todo el historial/)).toBeInTheDocument()
  })

  it('la pestaña de facturas lista las del periodo', async () => {
    const { user } = renderScreen(<InventoryPage />)
    await user.click(await screen.findByRole('button', { name: /^Facturas de compra/ }))
    expect(screen.getByText(/factura\(s\) de compra en el periodo/)).toBeInTheDocument()
  })

  it('abre los filtros, aplica uno y lo quita con su etiqueta', async () => {
    const { user } = renderScreen(<InventoryPage />)
    await user.click(await screen.findByRole('button', { name: /Filtros/ }))
    const material = screen.getAllByRole('combobox').find((c) => c.closest('label')?.textContent?.startsWith('Material'))!
    const option = [...material.querySelectorAll('option')].find((o) => o.value)!
    await user.selectOptions(material, option.value)
    const chip = await screen.findByRole('button', { name: new RegExp(`Material: ${option.textContent}`) })
    await user.click(chip)
    expect(screen.queryByRole('button', { name: /Material: / })).not.toBeInTheDocument()
  })

  it('busca en los discos en uso', async () => {
    const { user } = renderScreen(<InventoryPage tab="uso" />)
    await user.type(await screen.findByPlaceholderText('Número (#252), referencia…'), 'zzz-no-existe')
    expect(screen.getByText('No hay discos en utilización con estos filtros.')).toBeInTheDocument()
  })

  it('los accesos directos abren el ingreso o la entrega', async () => {
    renderScreen(<InventoryPage ingreso="" />)
    expect(await screen.findByText('Registrar ingreso de discos nuevos')).toBeInTheDocument()
  })

  it('el estado de existencias llega desde el enlace', async () => {
    renderScreen(<InventoryPage estado="agotado" entrega="" />)
    expect(await screen.findByText('Inventario de discos')).toBeInTheDocument()
  })
})
