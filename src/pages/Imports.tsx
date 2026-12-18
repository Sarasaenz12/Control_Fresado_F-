// ===== Importaciones: historial de fresados e inventario de discos =====
import { useState } from 'react'
import { Boxes, History, Upload } from 'lucide-react'
import { useApp } from '../store/store'
import { Badge, Button, Card, Empty, PageHeader } from '../components/ui'
import { fdatetime } from '../domain/labels'
import { InventoryImportWizard } from '../components/inventory-import'
import { MillingImportWizard } from '../components/milling-import'

export function ImportsPage({ embedded }: { embedded?: boolean }) {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const [inv, setInv] = useState(false)
  return (
    <div className="anim-in">
      <PageHeader
        section={embedded}
        title="Importaciones"
        subtitle="Migra el historial de fresados (Google Forms / Sheets) y el inventario de discos de las hojas de Camila. No se importan órdenes antiguas del sistema comercial."
        actions={
          <>
            <Button icon={Boxes} onClick={() => setInv(true)}>
              Importar inventario
            </Button>
            <Button variant="primary" icon={Upload} onClick={() => setOpen(true)}>
              Importar fresados
            </Button>
          </>
        }
      />
      <Card title="Importaciones realizadas" icon={History} pad={false}>
        {s.imports.length ? (
          <div className="divide-y divide-line/70">
            {s.imports.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <span className="w-40 font-medium">{fdatetime(b.at)}</span>
                <span className="flex-1 font-semibold">
                  {b.fileName} <span className="font-normal text-ink-3">· {b.source}</span>
                </span>
                <Badge tone="ok">{b.imported} importados</Badge>
                {b.duplicates > 0 && <Badge tone="mute">{b.duplicates} duplicados</Badge>}
                {b.review > 0 && <Badge tone="warn">{b.review} en revisión</Badge>}
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Sin importaciones" />
        )}
      </Card>
      <Card title="Cómo se conserva la información" className="mt-4">
        <ul className="space-y-1.5 text-sm text-ink-2">
          <li>
            • Cada registro importado guarda su <b>fecha original</b> y su <b>procedencia</b> (archivo y hoja).
          </li>
          <li>
            • Un fresado histórico sin orden digital se conserva como <b>registro histórico</b>; no se inventa una orden.
          </li>
          <li>
            • En el inventario, los discos ya entregados o retirados se registran <b>sin sumar existencias</b>, y si el número ya tiene fresados se{' '}
            <b>vincula</b> al disco existente en vez de duplicarlo.
          </li>
          <li>
            • Los duplicados se omiten y los registros incompletos o con datos desconocidos quedan <b>pendientes de revisión</b>.
          </li>
        </ul>
      </Card>
      {open && <MillingImportWizard onClose={() => setOpen(false)} />}
      {inv && <InventoryImportWizard onClose={() => setInv(false)} />}
    </div>
  )
}
