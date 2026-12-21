import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import {
  Alert,
  BackButton,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Empty,
  Field,
  IconButton,
  Kpi,
  Modal,
  PageHeader,
  Pager,
  Progress,
  SearchInput,
  Segmented,
  Select,
  Skeleton,
  Spinner,
  Stat,
  Stepper,
  Tabs,
  Toasts,
  Toggle,
  cx,
  useIsMobile,
  useMedia,
} from '.'

describe('cx y useMedia', () => {
  it('cx une solo las clases verdaderas', () => {
    expect(cx('a', false, null, undefined, 0, 'b')).toBe('a b')
  })

  it('useMedia sigue los cambios de la consulta', () => {
    let listener: () => void = () => undefined
    const mq = { matches: false, addEventListener: (_: string, l: () => void) => (listener = l), removeEventListener: vi.fn() }
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue(mq as unknown as MediaQueryList)
    const { result, unmount } = renderHook(() => useMedia('(x)'))
    expect(result.current).toBe(false)
    mq.matches = true
    act(() => listener())
    expect(result.current).toBe(true)
    unmount()
    expect(mq.removeEventListener).toHaveBeenCalled()
    expect(renderHook(() => useIsMobile()).result.current).toBe(true)
    spy.mockRestore()
  })
})

describe('Botones', () => {
  it('Button con ícono, tamaños y variantes; cargando queda deshabilitado', async () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <Button icon={Plus} size="sm" variant="primary" onClick={onClick}>
        Nuevo
      </Button>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo' }))
    expect(onClick).toHaveBeenCalledOnce()
    rerender(
      <Button loading variant="danger" size="lg">
        Borrar
      </Button>,
    )
    expect(screen.getByRole('button', { name: 'Borrar' })).toBeDisabled()
    rerender(<Button variant="ghost">Fantasma</Button>)
    rerender(<Button variant="accent">Acento</Button>)
    expect(screen.getByRole('button', { name: 'Acento' })).toBeEnabled()
  })

  it('IconButton usa la etiqueta como nombre accesible', () => {
    render(<IconButton icon={Plus} label="Agregar" />)
    expect(screen.getByRole('button', { name: 'Agregar' })).toHaveAttribute('title', 'Agregar')
  })
})

describe('Presentación', () => {
  it('Badge, Card, PageHeader, Empty, Spinner, Skeleton, Progress, Stat y Stepper', () => {
    const { container } = render(
      <>
        <Badge dot tone="ok">
          Lista
        </Badge>
        <Card title="Título" icon={Plus} subtitle="Sub" action={<span>acción</span>}>
          contenido
        </Card>
        <Card pad={false}>sin título</Card>
        <PageHeader title="Página" subtitle="detalle" actions={<span>acciones</span>} back={<span>volver</span>} />
        <PageHeader section title="Sección" />
        <Empty title="Vacío" body="Nada aquí" action={<span>crear</span>} />
        <Spinner label="Cargando" />
        <Skeleton className="h-4" />
        <Progress value={150} tone="ok" />
        <Progress value={-10} />
        <Stat label="Bien" value={1} tone="ok" />
        <Stat label="Mal" value={2} tone="bad" />
        <Stat label="Ojo" value={3} tone="warn" />
        <Stepper steps={['Uno', 'Dos', 'Tres']} current={1} />
      </>,
    )
    for (const t of ['Lista', 'Título', 'Sub', 'acción', 'sin título', 'Página', 'Sección', 'Vacío', 'Nada aquí', 'Cargando', '✓', 'Dos']) {
      expect(screen.getByText(t)).toBeInTheDocument()
    }
    const bars = container.querySelectorAll<HTMLElement>('[style]')
    expect([...bars].map((b) => b.style.width)).toEqual(['100%', '0%'])
  })

  it('Alert con título, contenido y acción en cada tono', () => {
    const { rerender } = render(
      <Alert tone="warn" title="Atención" action={<span>ver</span>}>
        Detalle
      </Alert>,
    )
    expect(screen.getByText('Atención')).toBeInTheDocument()
    expect(screen.getByText('Detalle')).toBeInTheDocument()
    for (const tone of ['bad', 'ok', 'info'] as const) rerender(<Alert tone={tone}>{tone}</Alert>)
    expect(screen.getByText('info')).toBeInTheDocument()
  })

  it('Kpi es botón solo cuando es clicable', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<Kpi label="Órdenes" value={5} icon={Plus} hint="hoy" tone="warn" active onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: /Órdenes/ }))
    expect(onClick).toHaveBeenCalledOnce()
    rerender(<Kpi label="Discos" value={3} icon={Plus} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Formularios', () => {
  it('Field muestra obligatorio, error o pista', () => {
    const { rerender } = render(
      <Field label="Nombre" required error="Falta el nombre">
        <input />
      </Field>,
    )
    expect(screen.getByText('*')).toBeInTheDocument()
    expect(screen.getByText('Falta el nombre')).toBeInTheDocument()
    rerender(
      <Field label="Nombre" hint="Como aparece en la orden">
        <input />
      </Field>,
    )
    expect(screen.getByText('Como aparece en la orden')).toBeInTheDocument()
  })

  it('Select con opción vacía entrega el valor elegido', async () => {
    const onChange = vi.fn()
    render(<Select aria-label="Color" value="" placeholder="Elige" onChange={onChange} options={[{ value: 'a1', label: 'A1' }]} />)
    expect(screen.getByRole('option', { name: 'Elige' })).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Color' }), 'a1')
    expect(onChange).toHaveBeenCalledWith('a1')
  })

  it('SearchInput escribe y se limpia con el botón', async () => {
    function Host() {
      const [v, setV] = useState('')
      return <SearchInput autoFocus value={v} onChange={setV} placeholder="Buscar" />
    }
    render(<Host />)
    const input = screen.getByPlaceholderText('Buscar')
    await userEvent.type(input, 'ZR')
    expect(input).toHaveValue('ZR')
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(input).toHaveValue('')
  })

  it('Segmented y Toggle avisan el cambio', async () => {
    const onSeg = vi.fn()
    const onTog = vi.fn()
    render(
      <>
        <Segmented
          value="a"
          size="sm"
          onChange={onSeg}
          options={[
            { value: 'a', label: 'Uno' },
            { value: 'b', label: 'Dos' },
          ]}
        />
        <Segmented value="a" onChange={onSeg} options={[{ value: 'a', label: 'Solo' }]} />
        <Toggle checked={false} onChange={onTog} label="Activo" />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Dos' }))
    expect(onSeg).toHaveBeenCalledWith('b')
    await userEvent.click(screen.getByRole('switch', { name: 'Activo' }))
    expect(onTog).toHaveBeenCalledWith(true)
  })
})

describe('Navegación', () => {
  it('Tabs muestra el conteo solo si es mayor que cero', async () => {
    const onChange = vi.fn()
    render(
      <Tabs
        value="a"
        onChange={onChange}
        tabs={[
          { value: 'a', label: 'Pendientes', count: 3, icon: Plus },
          { value: 'b', label: 'Hechas', count: 2 },
          { value: 'c', label: 'Vacías', count: 0 },
        ]}
      />,
    )
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Hechas/ }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('Pager no aparece con una sola página y navega entre páginas', async () => {
    const onPage = vi.fn()
    const { rerender, container } = render(<Pager page={0} total={10} pageSize={15} onPage={onPage} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<Pager page={1} total={40} pageSize={15} onPage={onPage} />)
    expect(screen.getByText('16–30 de 40')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(onPage.mock.calls).toEqual([[0], [2]])
  })
})

describe('DataTable', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ id: 'r' + i, n: i }))
  const columns = [{ key: 'n', label: 'Número', align: 'right' as const, render: (r: { n: number }) => r.n }]

  it('pagina, y la fila (tabla o tarjeta) responde al clic y al teclado', async () => {
    const onRow = vi.fn()
    render(<DataTable rows={rows} rowKey={(r) => r.id} columns={columns} onRow={onRow} mobileCard={(r) => <span>tarjeta {r.n}</span>} pageSize={5} />)
    expect(screen.getByText('1–5 de 20')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('cell')[0])
    expect(onRow).toHaveBeenLastCalledWith(rows[0])
    const card = screen.getByText('tarjeta 1').parentElement!
    fireEvent.keyDown(card, { key: 'Enter' })
    expect(onRow).toHaveBeenLastCalledWith(rows[1])
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('tarjeta 5')).toBeInTheDocument()
  })

  it('la tabla que se desplaza de lado se puede enfocar para recorrerla con el teclado', () => {
    render(<DataTable rows={rows} rowKey={(r) => r.id} columns={columns} mobileCard={(r) => <span>tarjeta {r.n}</span>} />)
    expect(screen.getByRole('table').parentElement).toHaveAttribute('tabindex', '0')
  })

  it('sin filas muestra el vacío por defecto o el que se le pase', () => {
    const { rerender } = render(<DataTable rows={[]} rowKey={(r: { id: string }) => r.id} columns={[]} mobileCard={() => null} />)
    expect(screen.getByText('Sin resultados')).toBeInTheDocument()
    rerender(<DataTable rows={[]} rowKey={(r: { id: string }) => r.id} columns={[]} mobileCard={() => null} empty={<p>Nada</p>} />)
    expect(screen.getByText('Nada')).toBeInTheDocument()
  })

  it('sin acción de fila las tarjetas no son botones', () => {
    render(<DataTable rows={rows.slice(0, 2)} rowKey={(r) => r.id} columns={columns} mobileCard={(r) => <span>t{r.n}</span>} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Modal y ConfirmDialog', () => {
  it('con teclado: se anuncia por su título, recibe el foco, no lo deja escapar y lo devuelve al cerrar', async () => {
    function Probe() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Abrir</button>
          <Modal open={open} onClose={() => setOpen(false)} title="Entregar disco" footer={<button>Guardar</button>}>
            <input aria-label="Disco" />
          </Modal>
        </>
      )
    }
    const user = userEvent.setup()
    render(<Probe />)
    const opener = screen.getByRole('button', { name: 'Abrir' })
    await user.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Entregar disco' })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    // Tab desde el último control vuelve al primero (el foco no se va a la página de atrás).
    screen.getByRole('button', { name: 'Guardar' }).focus()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Guardar' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(opener)
  })

  it('Modal cerrado no dibuja nada; abierto bloquea el scroll y se cierra con Escape, la X o el fondo', async () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <Modal open={false} onClose={onClose} title="Título">
        cuerpo
      </Modal>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    rerender(
      <Modal open onClose={onClose} title="Título" subtitle="Sub" footer={<span>pie</span>} size="xl">
        cuerpo
      </Modal>,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(window, { key: 'Escape' })
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await userEvent.click(screen.getByRole('presentation'))
    expect(onClose).toHaveBeenCalledTimes(3)
    rerender(
      <Modal open={false} onClose={onClose} title="Título">
        cuerpo
      </Modal>,
    )
    expect(document.body.style.overflow).toBe('')
  })

  it('ConfirmDialog exige un motivo de al menos 5 caracteres', async () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(<ConfirmDialog open onClose={onClose} onConfirm={onConfirm} title="¿Seguro?" body="Explica" danger requireReason confirmLabel="Anular" />)
    await userEvent.click(screen.getByRole('button', { name: 'Anular' }))
    expect(screen.getByText('Describe el motivo (mínimo 5 caracteres).')).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
    await userEvent.type(screen.getByRole('textbox'), '  Disco equivocado  ')
    await userEvent.click(screen.getByRole('button', { name: 'Anular' }))
    expect(onConfirm).toHaveBeenCalledWith('Disco equivocado')
    expect(onClose).toHaveBeenCalled()
  })

  it('ConfirmDialog sin motivo confirma directo', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog open onClose={vi.fn()} onConfirm={onConfirm} title="¿Seguro?" />)
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(onConfirm).toHaveBeenCalledWith('')
  })
})

describe('Toasts', () => {
  it('muestra cada aviso con su tono y se cierra', async () => {
    const onDismiss = vi.fn()
    render(
      <Toasts
        onDismiss={onDismiss}
        toasts={[
          { id: '1', tone: 'ok', title: 'Guardado', body: 'Todo bien' },
          { id: '2', tone: 'bad', title: 'Error' },
          { id: '3', tone: 'info', title: 'Info' },
          { id: '4', tone: 'warn', title: 'Ojo' },
        ]}
      />,
    )
    expect(screen.getByText('Todo bien')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Cerrar aviso' })[1])
    expect(onDismiss).toHaveBeenCalledWith('2')
  })
})

describe('objetivos táctiles en celular (pointer: coarse)', () => {
  it('BackButton vuelve con un toque y es lo bastante alto en pantallas táctiles', async () => {
    const onClick = vi.fn()
    render(<BackButton onClick={onClick}>Discos</BackButton>)
    const back = screen.getByRole('button', { name: 'Discos' })
    await userEvent.click(back)
    expect(onClick).toHaveBeenCalledOnce()
    expect(back.className).toContain('touch:min-h-10')
  })

  it('los botones pequeños, los iconos y los segmentos crecen a 40 px en pantallas táctiles', () => {
    render(
      <>
        <Button size="sm">Pequeño</Button>
        <IconButton icon={Plus} label="Agregar" />
        <Segmented value="a" onChange={() => {}} options={[{ value: 'a', label: 'Día' }]} />
      </>,
    )
    expect(screen.getByRole('button', { name: 'Pequeño' }).className).toContain('touch:h-10')
    expect(screen.getByRole('button', { name: 'Agregar' }).className).toContain('touch:h-10')
    // Un título largo no debe aplastar el icono (p. ej. «Cerrar» de un diálogo).
    expect(screen.getByRole('button', { name: 'Agregar' }).className).toContain('shrink-0')
    expect(screen.getByRole('button', { name: 'Día' }).className).toContain('touch:min-h-10')
  })
})

describe('mensajes anunciados (lectores de pantalla)', () => {
  it('un error del servidor se anuncia en cuanto aparece; un aviso informativo no interrumpe', () => {
    render(
      <>
        <Alert tone="bad" title="No se pudo guardar" />
        <Alert tone="info" title="Dato" />
      </>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  it('el error de un campo queda en una región que se lee sin cortar a quien escribe', () => {
    render(
      <Field label="Cantidad" error="Debe ser mayor que cero">
        <input />
      </Field>,
    )
    expect(screen.getByText('Debe ser mayor que cero').closest('[aria-live="polite"]')).not.toBeNull()
  })

  it('los avisos flotantes se leen sin interrumpir', () => {
    render(<Toasts toasts={[{ id: 't1', tone: 'ok', title: 'Guardado' }]} onDismiss={() => {}} />)
    expect(screen.getByText('Guardado').closest('[aria-live="polite"]')).not.toBeNull()
  })
})
