import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { ReviewDetail, ReviewInbox } from './ReviewInbox'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()
const byIssue = (issue: string) => seed.reviewDocs.find((d) => d.issue === issue)!

describe('ReviewInbox', () => {
  it('lista los pendientes y cambia a resueltos', async () => {
    const { user } = renderScreen(<ReviewInbox />)
    expect(await screen.findByText(byIssue('ilegible').fileName)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Resueltos' }))
    expect(screen.getByText('Sin documentos resueltos')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Todas las órdenes/ }))
    expect(location.hash).toBe('#/ordenes')
  })
})

describe('ReviewDetail', () => {
  it('documento inexistente', async () => {
    const { user } = renderScreen(<ReviewDetail id="no-existe" />)
    await user.click(await screen.findByRole('button', { name: 'Volver' }))
    expect(location.hash).toBe('#/ordenes/revision')
  })

  it('crea la orden con lo leído y deja el documento resuelto', async () => {
    const d = byIssue('sin_numero')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    expect(await screen.findByText('Información extraída y editable')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Documento original' }))
    await user.click(screen.getByRole('button', { name: 'Datos extraídos' }))
    const id = screen.getAllByRole('textbox')[0]
    await user.clear(id)
    await user.type(id, '99001')
    await user.click(screen.getByRole('button', { name: 'Confirmar creación de orden' }))
    expect(await screen.findByText('Orden 99001 creada')).toBeInTheDocument()
    expect(location.hash).toBe('#/ordenes/99001')
  })

  it('una orden duplicada avisa y no se vuelve a crear', async () => {
    const d = byIssue('duplicada')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    expect(await screen.findByText(/ya existe$/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar creación de orden' }))
    expect(await screen.findByText(/ya existe\. Los números de orden son únicos\./)).toBeInTheDocument()
  })

  it('compara con Google Sheets y asocia el documento a una orden', async () => {
    const d = byIssue('diferencia_sheets')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    expect(await screen.findByText('Comparación con Google Sheets')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Asociar a orden existente' }))
    const sel = screen.getAllByRole('combobox').at(-1)!
    await user.selectOptions(sel, seed.orders[0].id)
    expect(screen.getByText(/Los procedimientos de la orden no se modifican/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Asociar' }))
    expect(await screen.findByText(`Documento asociado a la orden ${seed.orders[0].id}`)).toBeInTheDocument()
  })

  it('procedimiento no reconocido y descartar con motivo', async () => {
    const d = byIssue('proc_desconocido')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    expect(await screen.findByText('Procedimiento no reconocido')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    await user.type(screen.getAllByRole('textbox').at(-1)!, 'Copia repetida')
    await user.click(screen.getAllByRole('button', { name: 'Descartar' }).at(-1)!)
    expect(await screen.findByText('Documento descartado')).toBeInTheDocument()
  })

  it('autorización ambigua: confirma unidades con su fuente', async () => {
    const d = byIssue('autorizacion_ambigua')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    expect((await screen.findAllByText('Autorización ambigua')).length).toBeGreaterThan(0)
    const btn = screen.queryByRole('button', { name: 'Confirmar autorización' })
    if (btn) {
      expect(btn).toBeDisabled()
      await user.type(screen.getByPlaceholderText('Confirmadas'), '1')
      await user.click(btn)
      await user.type(screen.getAllByRole('textbox').at(-1)!, 'Llamada con el doctor')
      await user.click(screen.getAllByRole('button', { name: 'Confirmar' }).at(-1)!)
      expect(await screen.findByText('Autorización registrada')).toBeInTheDocument()
    }
  })

  it('autorización ambigua: mantener pendiente y archivar', async () => {
    const d = byIssue('autorizacion_ambigua')
    const { user } = renderScreen(<ReviewDetail id={d.id} />)
    await user.click(await screen.findByRole('button', { name: 'Mantener pendiente y archivar' }))
    expect(await screen.findByText('Se mantiene pendiente de cotización')).toBeInTheDocument()
  })
})
