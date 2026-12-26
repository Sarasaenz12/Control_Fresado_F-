import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { LabProfileFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
let puts: unknown[]
let logoStatus: number

beforeEach(() => {
  let profile = { name: 'VANTIA', phone: null as string | null, email: null, address: null, footerNote: 'Nota demo', hasLogo: false }
  puts = []
  logoStatus = 200
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:logo', revokeObjectURL: () => undefined }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const logo = new URL(req.url).pathname.endsWith('/logo')
      if (req.method === 'GET') return logo ? new Response('png') : json(200, profile)
      if (logo) {
        if (logoStatus !== 200)
          return json(logoStatus, { status: logoStatus, code: 'LOGO_INVALID', message: 'El logo debe ser una imagen PNG o JPEG que abra bien.' })
        profile = { ...profile, hasLogo: true }
        return json(200, profile)
      }
      const body = await req.json()
      puts.push(body)
      profile = { ...profile, ...body }
      return json(200, profile)
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})
const upload = async () =>
  fireEvent.change(await screen.findByLabelText('Archivo del logo'), { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } })

describe('LabProfileFromApi', () => {
  it('guarda el contacto; el nombre es obligatorio', async () => {
    const { user } = renderWithQueries(<LabProfileFromApi />)
    const name = await screen.findByLabelText(/Nombre/)
    await user.type(screen.getByLabelText('Celular'), '300 000 0000')
    await user.clear(name)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Escribe el nombre.')).toBeInTheDocument()
    expect(puts).toEqual([])
    await user.type(name, 'VANTIA')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(puts).toEqual([{ name: 'VANTIA', phone: '300 000 0000', email: null, address: null, footerNote: 'Nota demo' }]))
    expect(toast).toHaveBeenCalledWith({ tone: 'ok', title: 'Datos guardados' })
  })

  it('sube el logo y lo muestra', async () => {
    renderWithQueries(<LabProfileFromApi />)
    expect(await screen.findByText('Sin logo')).toBeInTheDocument()
    await upload()
    expect(await screen.findByAltText('Logo de VANTIA')).toBeInTheDocument()
  })

  it('dice por qué no sirvió un logo', async () => {
    logoStatus = 422
    renderWithQueries(<LabProfileFromApi />)
    await upload()
    expect(await screen.findByText(/que abra bien/)).toBeInTheDocument()
    expect(screen.getByText('Sin logo')).toBeInTheDocument()
  })
})
