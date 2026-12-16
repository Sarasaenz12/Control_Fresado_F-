import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../../data/seed'
import { renderScreen } from '../../test/render'
import { CatalogsPanel, GeneralSettings } from '.'
import { PasswordModal } from './PasswordModal'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 2048,
}))

const seed = buildSeed()
const color = seed.catalogs.colors[0]

describe('CatalogsPanel', () => {
  it('arranca en procedimientos y cambia de catálogo', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    expect(await screen.findByText('Define si cada procedimiento requiere fresado.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Colores/ }))
    expect(screen.getByText(color.name)).toBeInTheDocument()
  })

  it('crea una opción y no deja repetir un nombre', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    await user.click(await screen.findByRole('button', { name: /^Colores/ }))
    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    const name = screen.getByRole('textbox')
    await user.type(name, color.name)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Ya existe una opción con ese nombre.')).toBeInTheDocument()
    await user.clear(name)
    await user.type(name, 'Color de prueba')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Opción creada')).toBeInTheDocument()
  })

  it('desactiva una opción y edita otra', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    await user.click((await screen.findAllByRole('switch', { name: 'Desactivar' }))[0])
    expect(await screen.findByText('Opción desactivada')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Editar' })[1])
    expect(screen.getByText('Editar opción')).toBeInTheDocument()
    expect(screen.getByText(/Si no lo requiere, no genera asignación/)).toBeInTheDocument()
  })

  it('una referencia incompleta no se guarda', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    await user.click(await screen.findByRole('button', { name: /^Referencias de discos/ }))
    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Completa material, marca, tipo, diámetro, altura y color.')).toBeInTheDocument()
  })

  it('los diámetros piden su medida en milímetros', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    await user.click(await screen.findByRole('button', { name: /^Diámetros/ }))
    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    expect(screen.getByText('Medida en milímetros')).toBeInTheDocument()
    await user.type(screen.getByRole('spinbutton'), '98')
  })

  it('stock mínimo: valida y guarda el general y el de una referencia', async () => {
    const { user } = renderScreen(<CatalogsPanel />)
    await user.click(await screen.findByRole('button', { name: /^Stock mínimo/ }))
    const general = screen.getByRole('spinbutton', { name: 'Stock mínimo general' })
    await user.clear(general)
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[0])
    expect(await screen.findByText('Mínimo general no válido')).toBeInTheDocument()
    await user.type(general, '4')
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[0])
    expect(await screen.findByText('Mínimo general: 4')).toBeInTheDocument()
    const ref = screen.getAllByRole('spinbutton', { name: /Stock mínimo de / })[0]
    await user.clear(ref)
    await user.type(ref, '7')
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[1])
    expect(await screen.findByText(/: mínimo 7$/)).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Usar general' })[0])
    expect(await screen.findByText(/usa el mínimo general$/)).toBeInTheDocument()
  })
})

describe('GeneralSettings', () => {
  it('guarda el perfil y cambia preferencias', async () => {
    const { user } = renderScreen(<GeneralSettings />)
    await user.click(await screen.findByRole('button', { name: 'Guardar perfil' }))
    expect(await screen.findByText('Perfil actualizado')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '2026-12-31' }))
    await user.click(screen.getAllByRole('switch')[0])
    expect(screen.getByText('2 KB')).toBeInTheDocument()
  })

  it('crea una copia simulada y pide confirmar el restablecimiento', async () => {
    const { user } = renderScreen(<GeneralSettings />)
    await user.click(await screen.findByRole('button', { name: 'Crear copia ahora' }))
    expect(await screen.findByText('Copia de seguridad simulada completada', {}, { timeout: 3000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Restablecer datos de demostración' }))
    expect(screen.getByRole('button', { name: 'Restablecer' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    expect(screen.getByText('Confirmar nueva contraseña')).toBeInTheDocument()
  })
})

describe('PasswordModal', () => {
  it('valida y simula el cambio', async () => {
    const onClose = vi.fn()
    const { user } = renderScreen(<PasswordModal open onClose={onClose} />)
    await user.click(await screen.findByRole('button', { name: 'Actualizar' }))
    expect(screen.getByText('Escribe tu contraseña actual.')).toBeInTheDocument()
    const [current, next, confirm] = document.querySelectorAll<HTMLInputElement>('input[type="password"]')
    await user.type(current, 'actual')
    await user.type(next, 'nueva1234')
    await user.type(confirm, 'nueva1234')
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    expect(await screen.findByText('Contraseña actualizada (simulado)')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })
})
