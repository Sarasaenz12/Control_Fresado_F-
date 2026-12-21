import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { buildSeed } from '../data/seed'
import { renderScreen } from '../test/render'
import { AlertsBell } from './AlertsBell'
import { GlobalSearch } from './GlobalSearch'
import { MobileNav } from './MobileNav'
import { Shell } from './Shell'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

const seed = buildSeed()

describe('Shell', () => {
  it('dibuja el menú, la barra superior y el contenido', async () => {
    renderScreen(
      <Shell onLogout={vi.fn()}>
        <p>Contenido</p>
      </Shell>,
    )
    expect(await screen.findByText('Contenido')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Inventario/ }).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Búsqueda global')).toBeInTheDocument()
  })

  it('colapsa y expande la barra lateral', async () => {
    const { user } = renderScreen(
      <Shell onLogout={vi.fn()}>
        <p>x</p>
      </Shell>,
    )
    // El nombre accesible coincide con el texto que se ve («Colapsar menú»), como pide WCAG 2.5.3.
    await user.click(await screen.findByRole('button', { name: 'Colapsar menú' }))
    await user.click(await screen.findByRole('button', { name: 'Expandir menú' }))
    expect(await screen.findByRole('button', { name: 'Colapsar menú' })).toBeInTheDocument()
  })

  it('el menú del usuario simula sin conexión y entonces aparece el indicador', async () => {
    const onLogout = vi.fn()
    const { user } = renderScreen(
      <Shell onLogout={onLogout}>
        <p>x</p>
      </Shell>,
    )
    await user.click((await screen.findAllByRole('button', { expanded: false })).find((b) => b.getAttribute('aria-haspopup') === 'menu')!)
    expect(screen.getByText(seed.settings.profile.email)).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Simular sin conexión' }))
    const indicator = await screen.findByRole('button', { name: /Estado de conexión: / })
    await user.click(indicator)
    expect(screen.getByText('Estado de conexión')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Simular conflicto' }))
    await user.click(screen.getByRole('switch', { name: 'Simular conexión' }))
    await user.click((await screen.findAllByRole('button', { expanded: false })).find((b) => b.getAttribute('aria-haspopup') === 'menu')!)
    await user.click(screen.getAllByRole('button', { name: 'Cerrar sesión' })[0])
    expect(onLogout).toHaveBeenCalled()
  })

  it('la búsqueda en el celular se abre y se cierra', async () => {
    const { user } = renderScreen(
      <Shell onLogout={vi.fn()}>
        <p>x</p>
      </Shell>,
    )
    await user.click(await screen.findByRole('button', { name: 'Buscar' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar búsqueda' }))
    expect(screen.queryByRole('button', { name: 'Cerrar búsqueda' })).not.toBeInTheDocument()
  })
})

describe('MobileNav', () => {
  it('«Más» abre todas las secciones y permite cerrar sesión', async () => {
    const onLogout = vi.fn()
    const { user } = renderScreen(<MobileNav path="/ordenes" counts={{ '/discrepancias': 2 }} onLogout={onLogout} />)
    await user.click(await screen.findByRole('button', { name: /Más/ }))
    expect(screen.getByRole('link', { name: /Configuración/ })).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(onLogout).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('link', { name: /Configuración/ })).not.toBeInTheDocument()
  })
})

describe('AlertsBell', () => {
  it('abre los avisos de inventario y se cierra con Escape o al hacer clic fuera', async () => {
    const { user } = renderScreen(<AlertsBell />)
    const bell = await screen.findByRole('button', { name: /^Avisos/ })
    // «Avisos: n» (sin paréntesis) para que el número visible quede dentro del nombre, como lo lee axe.
    expect(bell.getAttribute('aria-label')).toMatch(/^Avisos: \d+$/)
    // El número de la campana es decorativo: ya va en el nombre («Avisos (n)»).
    bell.querySelectorAll('span').forEach((badge) => expect(badge).toHaveAttribute('aria-hidden', 'true'))
    await user.click(bell)
    expect(screen.getByRole('dialog', { name: 'Avisos de inventario' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Avisos/ }))
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('desde un aviso se va al ingreso o al inventario', async () => {
    const { user } = renderScreen(<AlertsBell />)
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const ingreso = screen.queryAllByRole('button', { name: 'Ingreso' })[0]
    if (ingreso) {
      await user.click(ingreso)
      expect(location.hash).toContain('/inventario?ingreso=')
      await user.click(screen.getByRole('button', { name: /^Avisos/ }))
    }
    await user.click(screen.getByRole('button', { name: 'Ver todo en Inventario' }))
    expect(location.hash).toContain('/inventario?estado=reponer')
  })
})

describe('GlobalSearch', () => {
  it('busca órdenes y lleva a la elegida', async () => {
    const onPick = vi.fn()
    const o = seed.orders[0]
    const { user } = renderScreen(<GlobalSearch onPick={onPick} />)
    await user.type(await screen.findByLabelText('Búsqueda global'), o.id)
    expect(screen.getByText('Órdenes')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByText(`Orden ${o.id}`))
    expect(location.hash).toContain('/ordenes/' + o.id)
    expect(onPick).toHaveBeenCalled()
  })

  it('busca discos por número', async () => {
    const d = seed.discs.find((x) => x.number && x.status !== 'disponible')!
    const { user } = renderScreen(<GlobalSearch />)
    await user.type(await screen.findByLabelText('Búsqueda global'), d.number!)
    expect(screen.getByText('Discos')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getAllByText(d.number!)[0])
    expect(location.hash).toContain('/discos/')
  })

  it('sin coincidencias lo dice; Ctrl K enfoca el buscador', async () => {
    const { user } = renderScreen(<GlobalSearch />)
    const input = await screen.findByLabelText('Búsqueda global')
    await user.type(input, 'zzz-no-existe')
    expect(screen.getByText('Sin resultados para «zzz-no-existe»')).toBeInTheDocument()
    input.blur()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(document.activeElement).toBe(input)
  })

  it('encuentra documentos por revisar', async () => {
    const doc = seed.reviewDocs.find((d) => d.status === 'pendiente')
    if (!doc) return
    const { user } = renderScreen(<GlobalSearch />)
    await user.type(await screen.findByLabelText('Búsqueda global'), doc.fileName.slice(0, 6))
    fireEvent.mouseDown(screen.getByText(doc.fileName))
    expect(location.hash).toContain('/ordenes/revision/' + doc.id)
  })
})
