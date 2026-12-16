import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../../test/render'
import { InventoryImportWizard } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
vi.mock('../../services/spreadsheet', async (orig) => ({ ...(await orig<object>()), saveWorkbook: vi.fn(async () => undefined) }))

const noop = () => undefined

/** Avanza hasta la validación con la hoja de ejemplo elegida. */
async function toValidation(user: ReturnType<typeof renderScreen>['user'], sheetLabel?: string) {
  await screen.findByText('Importar inventario histórico')
  if (sheetLabel) await user.click(screen.getByText(sheetLabel))
  await user.click(screen.getByRole('button', { name: 'Continuar' }))
  await user.click(await screen.findByText('Usar hoja de ejemplo'))
  await user.click(await screen.findByRole('button', { name: 'Validar filas' }, { timeout: 3000 }))
}

describe('InventoryImportWizard', () => {
  it('arranca en la elección de hoja y explica cómo se lee el estado', async () => {
    renderScreen(<InventoryImportWizard onClose={noop} />)
    expect(await screen.findByText('Hoja de origen')).toBeInTheDocument()
    expect(screen.getByText(/Nunca se inventan fechas, números ni estados/)).toBeInTheDocument()
  })

  it('con la hoja de ejemplo de salida valida las filas y deja casos pendientes de revisión', async () => {
    const { user } = renderScreen(<InventoryImportWizard onClose={noop} />)
    await toValidation(user)
    expect(await screen.findByText('Pendientes de revisión')).toBeInTheDocument()
    expect(screen.getByText('Duplicado (se omite)')).toBeInTheDocument()
    expect(screen.getAllByText(/Estado vacío/).length).toBeGreaterThan(0)
  })

  it('importa las filas válidas, muestra el resumen y permite descargar las pendientes', async () => {
    const { user } = renderScreen(<InventoryImportWizard onClose={noop} />)
    await toValidation(user)
    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('Resumen antes de importar')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Importar \d+ filas$/ }))
    expect(await screen.findByText('Inventario importado')).toBeInTheDocument()
    expect(await screen.findByText('Importación de inventario completada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /descargar filas pendientes/i }))
  })

  it('la hoja de discos nuevos suma existencias', async () => {
    const { user } = renderScreen(<InventoryImportWizard onClose={noop} />)
    await toValidation(user, 'Zirconio nuevo ST')
    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText(/se suman al inventario disponible/)).toBeInTheDocument()
  })

  it('se puede volver atrás desde el paso de columnas', async () => {
    const { user } = renderScreen(<InventoryImportWizard onClose={noop} />)
    await screen.findByText('Hoja de origen')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(await screen.findByText('Usar hoja de ejemplo'))
    expect(await screen.findByText(/Revisa la correspondencia sugerida/, undefined, { timeout: 3000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(await screen.findByText('Usar hoja de ejemplo')).toBeInTheDocument()
  })
})
