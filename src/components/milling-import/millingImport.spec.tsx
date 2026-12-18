import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { renderScreen } from '../../test/render'
import { MillingImportWizard } from '.'
import { RowList } from './RowList'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
// Sin esperas artificiales ni lectura real de archivos: cada prueba fija lo que «contiene» el archivo.
vi.mock('../../services/wait', () => ({ wait: async () => undefined }))
const file = vi.hoisted(() => ({ rows: [] as Record<string, string>[], fail: false }))
vi.mock('../../services/spreadsheet', async (orig) => ({
  ...(await orig<object>()),
  readSpreadsheetFile: vi.fn(async () => {
    if (file.fail) throw new Error('ilegible')
    return [{ name: 'Hoja 1', rows: file.rows }]
  }),
}))

type User = ReturnType<typeof renderScreen>['user']
const upload = (user: User, name: string) => user.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, new File(['x'], name))

describe('MillingImportWizard', () => {
  it('Google Sheets: recorre todos los pasos e importa los válidos', async () => {
    const onClose = vi.fn()
    const { user } = renderScreen(<MillingImportWizard onClose={onClose} />)
    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByRole('button', { name: /Cargar «Fresados Camila/ }))
    expect(await screen.findByText(/registros encontrados/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText(/Relaciona las columnas/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Validar datos' }))
    expect(screen.getByText('Con inconsistencias')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText(/duplicados detectados/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByRole('button', { name: /^Importar \d+ registros$/ }))
    expect(await screen.findByText('Importación completada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Finalizar' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('CSV: sube un archivo, cambia de archivo y exige los campos obligatorios', async () => {
    file.rows = [{ Fecha: '01/03/2026', Proced: 'Corona', Cant: '1', Disco: 'ZR-00101' }]
    file.fail = false
    const { user } = renderScreen(<MillingImportWizard onClose={vi.fn()} />)
    await user.click(await screen.findByText('CSV'))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Selecciona un archivo CSV')).toBeInTheDocument()
    await upload(user, 'h.csv')
    expect(await screen.findByText('h.csv')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cambiar archivo' }))
    await upload(user, 'h.csv')
    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    const disco = screen.getAllByRole('combobox')[7]
    await user.selectOptions(disco, '')
    expect(screen.getByText(/Faltan campos obligatorios: Número de disco/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Validar datos' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(screen.getByText(/registros encontrados/)).toBeInTheDocument()
  })

  it('Excel: un archivo vacío o ilegible muestra el error', async () => {
    const { user } = renderScreen(<MillingImportWizard onClose={vi.fn()} />)
    await user.click(await screen.findByText('Excel'))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    file.rows = []
    file.fail = false
    await upload(user, 'h.xlsx')
    expect(await screen.findByText('El archivo no contiene registros.')).toBeInTheDocument()
    file.fail = true
    await upload(user, 'h.xlsx')
    expect(await screen.findByText(/No se pudo leer el archivo/)).toBeInTheDocument()
    file.fail = false
    await user.click(screen.getByRole('button', { name: 'Usar archivo de demostración' }))
    expect(await screen.findByText('historial_fresados_demo.csv')).toBeInTheDocument()
  })
})

describe('RowList', () => {
  it('sin filas muestra el mensaje, o nada si no hay mensaje', () => {
    const { rerender, container } = render(<RowList rows={[]} empty="Todo bien" />)
    expect(screen.getByText('Todo bien')).toBeInTheDocument()
    rerender(<RowList rows={[]} empty="" />)
    expect(container).toBeEmptyDOMElement()
  })
})
