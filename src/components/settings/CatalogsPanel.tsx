import { useState } from 'react'
import { Plus, PencilLine } from 'lucide-react'
import type { CatalogKey, ProcedureType } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, Button, Card, Toggle, cx } from '../ui'
import { minStockOf, referenceFull, stockByReference } from '../../domain/inventory'
import { nm } from '../domain'
import { catalogUsage, newCatalogItem } from '../../domain/catalogAdmin'
import { CatalogModal } from './CatalogModal'
import { MinStockPanel } from './MinStockPanel'

type CatView = CatalogKey | 'minStock'
const GROUPS: { title: string; items: { key: CatView; label: string; hint: string }[] }[] = [
  {
    title: 'Procedimientos y fresado',
    items: [
      { key: 'procedures', label: 'Tipos de procedimiento', hint: 'Define si cada procedimiento requiere fresado.' },
      { key: 'areas', label: 'Áreas', hint: 'Distingue los discos utilizados en clínica y en laboratorio.' },
      { key: 'reasons', label: 'Motivos de reproceso', hint: '' },
    ],
  },
  {
    title: 'Características de discos',
    items: [
      { key: 'materials', label: 'Materiales', hint: '' },
      { key: 'brands', label: 'Marcas', hint: '' },
      { key: 'colors', label: 'Colores', hint: '' },
      { key: 'thicknesses', label: 'Alturas y espesores', hint: 'Altura del disco en milímetros.' },
      { key: 'discTypes', label: 'Tipos de disco', hint: 'ST, DUO ML, HT, XT, 3D, PMMA…' },
      { key: 'diameters', label: 'Diámetros', hint: 'Diámetro del disco en milímetros.' },
      {
        key: 'references',
        label: 'Referencias de discos',
        hint: 'Combinación de material, marca, tipo, diámetro, altura y color. El nombre legible se genera automáticamente.',
      },
    ],
  },
  {
    title: 'Inventario',
    items: [
      { key: 'minStock', label: 'Stock mínimo', hint: 'Mínimo general y mínimo propio de cada referencia.' },
      { key: 'suppliers', label: 'Proveedores', hint: 'Opcional al registrar un ingreso de discos.' },
      { key: 'retireReasons', label: 'Motivos de retiro', hint: 'Opcionales al registrar una devolución.' },
    ],
  },
]
const CATS = GROUPS.flatMap((g) => g.items)

/** Catálogos: menú por grupos y lista de opciones con uso, activación y edición. */
export function CatalogsPanel() {
  const { s, act, toast } = useApp()
  const [view, setView] = useState<CatView>('procedures')
  const key = (view === 'minStock' ? 'references' : view) as CatalogKey
  const [edit, setEdit] = useState<any | null>(null)
  const list = s.catalogs[key] as any[]
  const meta = CATS.find((c) => c.key === view)!
  const stock = stockByReference(s)
  const usage = (id: string) => catalogUsage(s, key, id)
  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:block lg:px-0" aria-label="Catálogos">
        {GROUPS.map((g) => (
          <div key={g.title} className="contents lg:mb-3 lg:block">
            <p className="hidden px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-3 lg:block">{g.title}</p>
            {g.items.map((c) => (
              <button
                key={c.key}
                onClick={() => setView(c.key)}
                className={cx(
                  'flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium lg:w-full',
                  view === c.key ? 'bg-brand text-white' : 'bg-surface text-ink-2 hover:bg-canvas lg:bg-transparent',
                )}
              >
                {c.label}
                <span className={cx('text-xs', view === c.key ? 'text-white/70' : 'text-ink-3')}>
                  {c.key === 'minStock' ? s.settings.inventory.minStock : (s.catalogs[c.key as CatalogKey] as any[]).length}
                </span>
              </button>
            ))}
          </div>
        ))}
      </nav>
      {view === 'minStock' ? (
        <MinStockPanel />
      ) : (
        <Card
          title={meta.label}
          subtitle={meta.hint || 'Crea, edita o desactiva opciones. Las opciones en uso no se eliminan, solo se desactivan.'}
          action={
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setEdit(newCatalogItem(key))}>
              Agregar
            </Button>
          }
          pad={false}
        >
          <div className="divide-y divide-line/70">
            {list.map((it) => (
              <div key={it.id} className={cx('flex flex-wrap items-center gap-3 px-5 py-3', !it.active && 'opacity-60')}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{key === 'references' ? referenceFull(s, it.id) : it.name}</span>
                  <span className="block text-xs text-ink-3">
                    {key === 'references'
                      ? `${nm(s.catalogs.materials, it.material)}${it.code ? ' · código ' + it.code : ''} · ${stock.get(it.id) ?? 0} disponibles · mínimo ${minStockOf(s, it)} · `
                      : ''}
                    {usage(it.id)} registros asociados
                  </span>
                </span>
                {key === 'procedures' && (
                  <Badge tone={(it as ProcedureType).requiresMilling ? 'brand' : 'mute'}>
                    {(it as ProcedureType).requiresMilling ? 'Requiere fresado' : 'Sin fresado'}
                  </Badge>
                )}
                {!it.active && <Badge tone="mute">Desactivado</Badge>}
                <Toggle
                  checked={it.active}
                  label={it.active ? 'Desactivar' : 'Activar'}
                  onChange={(v) => {
                    act.upsertCatalog(key, { ...it, active: v })
                    toast({ tone: 'ok', title: v ? 'Opción activada' : 'Opción desactivada', body: v ? undefined : 'Se conserva en los registros existentes.' })
                  }}
                />
                <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(it)} aria-label="Editar" />
              </div>
            ))}
          </div>
        </Card>
      )}
      <CatalogModal item={edit} catKey={key} onClose={() => setEdit(null)} />
    </div>
  )
}
