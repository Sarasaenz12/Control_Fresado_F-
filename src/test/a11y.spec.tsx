// ===== Auditoría de accesibilidad automática (axe) =====
// Corre axe sobre los componentes compartidos y el marco de la app para que no vuelvan los errores graves que se
// corrigieron en el issue #47. El contraste no se mide aquí (jsdom no calcula colores): se revisó en vivo, y la
// paleta de `src/index.css` quedó en AA 4,5:1.
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { Plus } from 'lucide-react'
import { Alert, BackButton, Button, DataTable, Field, IconButton, Modal, Segmented, Select, Toggle } from '../components/ui'
import { Shell } from '../layout/Shell'
import { renderScreen } from './render'

// Sin IndexedDB: el almacén arranca con la semilla de datos ficticios y no guarda nada.
vi.mock('../services/storage', () => ({
  loadState: async () => null,
  saveState: async () => undefined,
  clearState: async () => undefined,
  storageEstimate: () => 0,
}))

/** Solo los errores graves o críticos, que es lo que pide el criterio del issue. */
async function seriousViolations(root: Element) {
  const { violations } = await axe.run(root, { rules: { 'color-contrast': { enabled: false } } })
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}

describe('axe sin errores graves', () => {
  it('componentes compartidos: diálogo con formulario, tabla, campos, avisos y controles', async () => {
    const rows = Array.from({ length: 3 }, (_, i) => ({ id: 'r' + i, n: i }))
    render(
      <main>
        <BackButton onClick={() => {}}>Discos</BackButton>
        <Alert tone="bad" title="No se pudo guardar" />
        <Segmented
          value="a"
          onChange={() => {}}
          options={[
            { value: 'a', label: 'Día' },
            { value: 'b', label: 'Semana' },
          ]}
        />
        <Toggle checked label="Desactivar" onChange={() => {}} />
        <IconButton icon={Plus} label="Agregar" />
        <DataTable rows={rows} rowKey={(r) => r.id} columns={[{ key: 'n', label: 'Número', render: (r) => r.n }]} mobileCard={(r) => <span>{r.n}</span>} />
        <Modal open onClose={() => {}} title="Registrar ingreso" footer={<Button>Guardar</Button>}>
          <Field label="Cantidad" error="Debe ser mayor que cero" required>
            <input className="input" inputMode="numeric" />
          </Field>
          <Select aria-label="Referencia" value="" onChange={() => {}} options={[{ value: '', label: 'Selecciona…' }]} />
        </Modal>
      </main>,
    )
    expect(await seriousViolations(document.body)).toEqual([])
  })

  it('marco de la app: menú, barra superior y avisos', async () => {
    renderScreen(
      <Shell onLogout={vi.fn()}>
        <h1>Inicio</h1>
      </Shell>,
    )
    await screen.findByRole('button', { name: /^Avisos/ })
    expect(await seriousViolations(document.body)).toEqual([])
  })
})
