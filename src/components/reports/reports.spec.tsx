import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../../test/render'
import { buildSeed } from '../../data/seed'
import { ConsumptionReport, CycleReport, FlowReport, MonthlyReport, RestockReport, StockReport } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))
// Sin guardar archivos de verdad al pulsar «Excel».
vi.mock('../../services/exporter', () => ({ exportFilteredXlsx: vi.fn() }))
vi.mock('../../services/spreadsheet', async (orig) => ({ ...(await orig<object>()), saveWorkbook: vi.fn(async () => undefined) }))

const seed = buildSeed()

describe('reportes de inventario', () => {
  it('Existencias: KPIs, gráficas y tabla por referencia', async () => {
    renderScreen(<StockReport f={{}} />)
    expect(await screen.findByText('Discos disponibles')).toBeInTheDocument()
    expect(screen.getByText('Referencias activas')).toBeInTheDocument()
    expect(screen.getAllByText('Existencias por referencia').length).toBeGreaterThan(0)
  })

  it('Existencias: un filtro sin coincidencias muestra la tabla vacía', async () => {
    renderScreen(<StockReport f={{ reference: 'no-existe' }} />)
    expect(await screen.findByText('Sin referencias con estos filtros.')).toBeInTheDocument()
  })

  it('Existencias: «Excel» avisa que se generó', async () => {
    const { user } = renderScreen(<StockReport f={{}} />)
    await user.click(await screen.findByRole('button', { name: 'Excel' }))
    expect(await screen.findByText('Excel generado')).toBeInTheDocument()
  })

  it('Reposición: lista agotadas y con stock bajo', async () => {
    renderScreen(<RestockReport f={{}} />)
    expect((await screen.findAllByText('Referencias agotadas')).length).toBeGreaterThan(0)
    expect(screen.getByText('Mínimo general')).toBeInTheDocument()
  })

  it('Reposición: sin referencias por reponer avisa que todo está bien', async () => {
    renderScreen(<RestockReport f={{ reference: 'no-existe' }} />)
    expect(await screen.findByText('Ninguna referencia necesita reposición')).toBeInTheDocument()
  })

  it('Consumo mensual: KPIs y detalle por referencia y mes', async () => {
    renderScreen(<ConsumptionReport f={{}} />)
    expect(await screen.findByText('Discos entregados en el periodo')).toBeInTheDocument()
    expect(screen.getByText('Detalle por referencia y mes')).toBeInTheDocument()
  })

  it('Consumo mensual: sin entregas en el periodo lo dice', async () => {
    renderScreen(<ConsumptionReport f={{ from: '2999-01-01' }} />)
    expect(await screen.findByText('Sin entregas en el periodo.')).toBeInTheDocument()
  })

  it('Ingresos y salidas: cambia la granularidad', async () => {
    const setG = vi.fn()
    const { user } = renderScreen(<FlowReport f={{}} g="mes" setG={setG} />)
    await user.click(await screen.findByRole('button', { name: 'Semana' }))
    expect(setG).toHaveBeenCalledWith('semana')
    expect(screen.getByText('Ingresos en el periodo')).toBeInTheDocument()
  })

  it('Ciclo de utilización: KPIs y tabla por disco', async () => {
    renderScreen(<CycleReport f={{}} />)
    expect(await screen.findByText('Discos retirados en el periodo')).toBeInTheDocument()
    expect(screen.getByText('Unidades fresadas y reprocesos por disco')).toBeInTheDocument()
  })

  it('Ciclo de utilización: sin trabajos en el periodo', async () => {
    renderScreen(<CycleReport f={{ from: '2999-01-01' }} />)
    expect(await screen.findByText('Sin trabajos en el periodo.')).toBeInTheDocument()
  })
})

describe('informe mensual', () => {
  it('pide confirmar la unidad de conteo y la guarda', async () => {
    const { user } = renderScreen(<MonthlyReport />)
    expect(await screen.findByText('Confirma la unidad de conteo de «Fresado»')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar unidad' }))
    expect(await screen.findByText('Unidad de conteo confirmada')).toBeInTheDocument()
    expect(screen.getAllByText(/Unidades fresadas físicamente/).length).toBeGreaterThan(0)
  })

  it('con la unidad confirmada se puede exportar y cambiar', async () => {
    const { user } = renderScreen(<MonthlyReport />)
    await user.click(await screen.findByRole('button', { name: 'Confirmar unidad' }))
    await user.click(await screen.findByRole('button', { name: 'Excel' }))
    expect(await screen.findByText('Informe mensual exportado')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))
    expect(await screen.findByText('Confirma la unidad de conteo de «Fresado»')).toBeInTheDocument()
    expect(seed.records.length).toBeGreaterThan(0)
  })
})
