import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../../data/seed'
import { lineStatus } from '../../domain/rules'
import { renderScreen } from '../../test/render'
import { DiscrepanciesTab, DocsTab, GeneralTab, LinesTab, OrderHeader, RecordsTab, ReprocessesTab } from '.'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const withRecords = seed.orders.find((o) => seed.records.some((r) => r.orderId === o.id && !r.voided))!
const withoutRecords = seed.orders.find((o) => !seed.records.some((r) => r.orderId === o.id))!
const withDocs = seed.orders.find((o) => o.documents.length)!
const withoutDocs = seed.orders.find((o) => !o.documents.length)!
const withDiscrepancy = seed.orders.find((o) => seed.discrepancies.some((d) => d.orderId === o.id))!
const withReprocess = seed.orders.find((o) => seed.reprocesses.some((r) => r.orderId === o.id))!
const quoting = seed.orders.find((o) => o.lines.some((l) => lineStatus(seed, l) === 'pendiente_cotizacion'))

describe('OrderHeader', () => {
  it('muestra la orden, su progreso y las cantidades', async () => {
    renderScreen(<OrderHeader o={withRecords} />)
    expect(await screen.findByText(`Orden ${withRecords.id}`)).toBeInTheDocument()
    expect(screen.getByText('Progreso de verificación')).toBeInTheDocument()
    expect(screen.getByText('Solicitadas')).toBeInTheDocument()
  })
})

describe('GeneralTab', () => {
  it('edita pago y observaciones pidiendo el motivo', async () => {
    const { user } = renderScreen(<GeneralTab o={withRecords} />)
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    expect(screen.getByText('Editar información general')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox'), 'pagada')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await user.type(await screen.findByPlaceholderText(/Se digitó el disco/), 'Pago confirmado')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Orden actualizada')).toBeInTheDocument()
  })
})

describe('LinesTab', () => {
  it('lista los procedimientos con sus acciones', async () => {
    renderScreen(<LinesTab o={withRecords} />)
    expect((await screen.findAllByText('Solicitada')).length).toBe(withRecords.lines.length)
    expect(screen.getAllByRole('button', { name: 'Editar' }).length).toBe(withRecords.lines.length)
  })

  it.runIf(!!quoting)('un procedimiento a cotizar abre la simulación de aceptación', async () => {
    const { user } = renderScreen(<LinesTab o={quoting!} />)
    await user.click(await screen.findByRole('button', { name: 'Simular aceptación de cotización' }))
    const qty = screen.getByRole('spinbutton')
    await user.clear(qty)
    await user.type(qty, '999')
    expect(Number((qty as HTMLInputElement).value)).toBeLessThan(999)
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  })
})

describe('RecordsTab', () => {
  it('agrupa los fresados y pide motivo para anular', async () => {
    const { user } = renderScreen(<RecordsTab o={withRecords} />)
    await user.click((await screen.findAllByRole('button', { name: 'Anular' }))[0])
    expect(await screen.findByText('Anular registro de fresado')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox'), 'Disco equivocado')
    await user.click(screen.getByRole('button', { name: 'Anular registro' }))
    expect(await screen.findByText('Registro anulado')).toBeInTheDocument()
  })

  it('sin fresados invita a verificar', async () => {
    renderScreen(<RecordsTab o={withoutRecords} />)
    expect(await screen.findByText('Aún no hay fresados registrados')).toBeInTheDocument()
  })
})

describe('DocsTab', () => {
  it('muestra el documento original y permite acercar y alejar', async () => {
    const { user } = renderScreen(<DocsTab o={withDocs} />)
    expect(await screen.findByText('Documento original conservado')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Acercar' }))
    await user.click(screen.getByRole('button', { name: 'Alejar' }))
    await user.click(screen.getAllByRole('button', { name: new RegExp(withDocs.documents[0].name) })[0])
  })

  it('sin documentos lo dice', async () => {
    renderScreen(<DocsTab o={withoutDocs} />)
    expect(await screen.findByText('Sin documentos originales')).toBeInTheDocument()
  })
})

describe('DiscrepanciesTab', () => {
  it('lista las discrepancias y abre el registro manual', async () => {
    const { user } = renderScreen(<DiscrepanciesTab o={withDiscrepancy} />)
    expect((await screen.findAllByText(/Autorizadas \d+ · fresadas/)).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Registrar manual' }))
  })

  it('sin discrepancias lo dice', async () => {
    renderScreen(<DiscrepanciesTab o={{ ...withoutRecords, id: 'SIN-DISC' }} />)
    expect(await screen.findByText('Sin discrepancias')).toBeInTheDocument()
  })
})

describe('ReprocessesTab', () => {
  it('lista los reprocesos con su resultado', async () => {
    renderScreen(<ReprocessesTab o={withReprocess} />)
    expect(await screen.findByText('Reprocesos')).toBeInTheDocument()
    expect(screen.getAllByText(/Válido|No válido|Pendiente/).length).toBeGreaterThan(0)
  })

  it('sin fresados verificados todavía no deja registrar reprocesos', async () => {
    renderScreen(<ReprocessesTab o={{ ...withoutRecords, id: 'SIN-REP' }} />)
    expect(await screen.findByText('Podrás registrar reprocesos cuando haya fresados verificados.')).toBeInTheDocument()
  })
})
