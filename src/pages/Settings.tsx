import React, { useEffect, useState } from 'react'
import { IntegrationsPage } from './Integrations'
import { ImportsPage } from './Imports'
import {
  Upload,
  ListTree,
  User,
  Monitor,
  ShieldCheck,
  HardDrive,
  Database,
  Plus,
  PencilLine,
  PlugZap,
  RotateCcw,
  Check,
  Palette,
  CloudUpload,
} from 'lucide-react'
import type { CatalogKey, ProcedureType } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, Card, ConfirmDialog, Field, Modal, PageHeader, Segmented, Select, Tabs, Toggle, cx } from '../components/ui'
import { fdatetime, uid } from '../domain/labels'
import { minStockOf, referenceFull, referenceName, stockByReference, stockState } from '../domain/inventory'
import { StockBadge } from '../components/inventory'
import { ReferenceFields } from '../components/ReferenceFields'
import { nm } from '../components/domain'
import { focusOnMount } from '../components/focus'
import { storageEstimate } from '../services/storage'
import { wait } from '../services/auth'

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

type SettingsTab = 'catalogos' | 'general' | 'integraciones' | 'importaciones'
export function SettingsPage({ tab: initial }: { tab?: string }) {
  const valid = (x?: string): SettingsTab => (['catalogos', 'general', 'integraciones', 'importaciones'].includes(x ?? '') ? (x as SettingsTab) : 'catalogos')
  const [tab, setTab] = useState<SettingsTab>(valid(initial))
  useEffect(() => setTab(valid(initial)), [initial])
  return (
    <div className="anim-in">
      <PageHeader title="Configuración" subtitle="Catálogos, preferencias, integraciones e importaciones del aplicativo." />
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={(v) => go(v === 'catalogos' ? '/configuracion' : '/configuracion?tab=' + v)}
          tabs={[
            { value: 'catalogos', label: 'Catálogos', icon: ListTree },
            { value: 'general', label: 'General', icon: User },
            { value: 'integraciones', label: 'Integraciones', icon: PlugZap },
            { value: 'importaciones', label: 'Importaciones', icon: Upload },
          ]}
        />
      </div>
      {tab === 'catalogos' && <Catalogs />}
      {tab === 'general' && <General />}
      {tab === 'integraciones' && <IntegrationsPage embedded />}
      {tab === 'importaciones' && <ImportsPage embedded />}
    </div>
  )
}

function Catalogs() {
  const { s, act, toast } = useApp()
  const [view, setView] = useState<CatView>('procedures')
  const key = (view === 'minStock' ? 'references' : view) as CatalogKey
  const [edit, setEdit] = useState<any | null>(null)
  const list = s.catalogs[key] as any[]
  const meta = CATS.find((c) => c.key === view)!
  const stock = stockByReference(s)
  const usage = (id: string) => {
    if (key === 'procedures') return s.orders.reduce((a, o) => a + o.lines.filter((l) => l.procedure === id).length, 0)
    if (key === 'reasons') return s.reprocesses.filter((r) => r.reason === id).length
    if (key === 'retireReasons') return s.discs.filter((d) => d.retireReason === id).length
    if (key === 'suppliers') return s.discs.filter((d) => d.supplier === id).length
    if (key === 'locations') return s.discs.filter((d) => d.location === id).length
    const field = {
      materials: 'material',
      brands: 'brand',
      colors: 'color',
      thicknesses: 'thickness',
      areas: 'area',
      discTypes: 'type',
      diameters: 'diameter',
      references: 'reference',
    }[key as string] as 'material'
    const refs = ['materials', 'brands', 'colors', 'thicknesses', 'discTypes', 'diameters'].includes(key)
      ? s.catalogs.references.filter((r) => (r as any)[field] === id).length
      : 0
    return s.discs.filter((d) => d[field] === id).length + refs
  }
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
            <Button
              size="sm"
              variant="primary"
              icon={Plus}
              onClick={() =>
                setEdit({
                  id: '',
                  name: '',
                  active: true,
                  ...(key === 'procedures' ? { requiresMilling: true } : {}),
                  ...(key === 'references' ? { material: '', brand: '', type: '', diameter: '', thickness: '', color: '', code: '' } : {}),
                })
              }
            >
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

/** Configuración de stock mínimo: valor general y personalización por referencia. */
function MinStockPanel() {
  const { s, act, toast } = useApp()
  const [general, setGeneral] = useState(String(s.settings.inventory.minStock))
  const [draft, setDraft] = useState<Record<string, string>>({})
  const stock = stockByReference(s)
  const c = s.catalogs
  const refs = c.references.filter((r) => r.active)
  const saveGeneral = () => {
    const v = Math.floor(+general)
    if (general === '' || !Number.isFinite(v) || v < 0) {
      toast({ tone: 'bad', title: 'Mínimo general no válido', body: 'Debe ser un número entero igual o mayor que 0.' })
      return
    }
    act.updateSettings({ inventory: { ...s.settings.inventory, minStock: v } })
    toast({ tone: 'ok', title: `Mínimo general: ${v}`, body: 'Los estados de existencias y los avisos se actualizaron.' })
  }
  const saveRef = (id: string, value: string | undefined) => {
    const r = c.references.find((x) => x.id === id)!
    const v = value === undefined || value === '' ? undefined : Math.floor(+value)
    if (v !== undefined && (!Number.isFinite(v) || v < 0)) {
      toast({ tone: 'bad', title: 'Mínimo no válido', body: 'Debe ser un número entero igual o mayor que 0.' })
      return
    }
    act.upsertCatalog('references', { ...r, minStock: v })
    setDraft((d) => {
      const n = { ...d }
      delete n[id]
      return n
    })
    toast({ tone: 'ok', title: v === undefined ? `${r.name}: usa el mínimo general` : `${r.name}: mínimo ${v}` })
  }
  return (
    <div className="space-y-4">
      <Card title="Mínimo general" subtitle="Se aplica a todas las referencias que no tienen un mínimo propio.">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Stock mínimo general" className="w-48">
            <input type="number" min={0} inputMode="numeric" className="input" value={general} onChange={(e) => setGeneral(e.target.value)} />
          </Field>
          <Button variant="primary" icon={Check} onClick={saveGeneral} disabled={general === String(s.settings.inventory.minStock)}>
            Guardar
          </Button>
          <p className="pb-2 text-xs text-ink-3">Disponible: más que el mínimo · Stock bajo: mayor que 0 e igual o menor al mínimo · Agotado: 0.</p>
        </div>
      </Card>
      <Card title="Mínimo por referencia" subtitle="Personaliza el mínimo de una referencia o déjalo vacío para usar el general." pad={false}>
        <div className="divide-y divide-line/70">
          {refs.map((r) => {
            const qty = stock.get(r.id) ?? 0
            const val = draft[r.id] ?? (r.minStock === undefined ? '' : String(r.minStock))
            const changed = draft[r.id] !== undefined && draft[r.id] !== (r.minStock === undefined ? '' : String(r.minStock))
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{referenceFull(s, r.id)}</span>
                  <span className="block text-xs text-ink-3">
                    {nm(c.materials, r.material)} · {qty} disponibles ·{' '}
                    {r.minStock === undefined ? `usa el mínimo general (${s.settings.inventory.minStock})` : 'mínimo propio'}
                  </span>
                </span>
                <StockBadge qty={qty} min={minStockOf(s, r)} />
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label={`Stock mínimo de ${referenceFull(s, r.id)}`}
                  className="input h-9 w-24"
                  value={val}
                  placeholder={String(s.settings.inventory.minStock)}
                  onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })}
                />
                <Button size="sm" variant="primary" disabled={!changed} onClick={() => saveRef(r.id, draft[r.id])}>
                  Guardar
                </Button>
                {r.minStock !== undefined && (
                  <Button size="sm" variant="ghost" onClick={() => saveRef(r.id, undefined)}>
                    Usar general
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

function CatalogModal({ item, catKey, onClose }: { item: any | null; catKey: CatalogKey; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>(item)
  const [err, setErr] = useState('')
  React.useEffect(() => {
    setD(item)
    setErr('')
  }, [item])
  if (!item || !d) return null
  const isNew = !item.id
  const save = () => {
    if (catKey === 'references') {
      if (['material', 'brand', 'type', 'diameter', 'thickness', 'color'].some((k) => !d[k])) {
        setErr('Completa material, marca, tipo, diámetro, altura y color.')
        return
      }
      const dup = s.catalogs.references.find(
        (r) => r.id !== d.id && ['material', 'brand', 'type', 'diameter', 'thickness', 'color'].every((k) => (r as any)[k] === d[k]),
      )
      if (dup) {
        setErr(`Ya existe la referencia ${referenceFull(s, dup.id)}.`)
        return
      }
      const id = d.id || uid('ref_').toLowerCase()
      const ms = d.minStock === '' || d.minStock === undefined || d.minStock === null ? undefined : Math.floor(+d.minStock)
      if (ms !== undefined && (!Number.isFinite(ms) || ms < 0)) {
        setErr('El stock mínimo debe ser un número entero igual o mayor que 0.')
        return
      }
      act.upsertCatalog('references', { ...d, id, code: d.code?.trim() || undefined, minStock: ms, name: referenceName(s.catalogs, d) })
      toast({ tone: 'ok', title: isNew ? 'Referencia creada' : 'Referencia actualizada' })
      onClose()
      return
    }
    const name = String(d.name ?? '').trim()
    if (name.length < 1) {
      setErr('Escribe un nombre.')
      return
    }
    if ((s.catalogs[catKey] as any[]).some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== d.id)) {
      setErr('Ya existe una opción con ese nombre.')
      return
    }
    act.upsertCatalog(catKey, { ...d, name, id: d.id || uid(catKey.slice(0, 3) + '_').toLowerCase() })
    toast({ tone: 'ok', title: isNew ? 'Opción creada' : 'Opción actualizada' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nueva opción' : 'Editar opción'}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {catKey === 'references' ? (
          err && <Alert tone="bad">{err}</Alert>
        ) : (
          <Field label="Nombre" error={err}>
            <input ref={focusOnMount} className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </Field>
        )}
        {catKey === 'references' && <ReferenceFields d={d} setD={setD} />}
        {(catKey === 'diameters' || catKey === 'thicknesses') && (
          <Field label="Medida en milímetros" hint="Se usa para generar el nombre de las referencias (98×18).">
            <input
              type="number"
              min={1}
              className="input"
              value={d.mm ?? ''}
              onChange={(e) => setD({ ...d, mm: e.target.value ? +e.target.value : undefined })}
            />
          </Field>
        )}
        {catKey === 'procedures' && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-line p-3">
              <div>
                <p className="text-sm font-semibold">Requiere fresado</p>
                <p className="text-xs text-ink-3">Si no lo requiere, no genera asignación de discos ni discrepancias.</p>
              </div>
              <Toggle checked={!!d.requiresMilling} onChange={(v) => setD({ ...d, requiresMilling: v })} />
            </div>
            {d.requiresMilling && (
              <Field label="Material por defecto">
                <Select
                  value={d.defaultMaterial ?? ''}
                  onChange={(v) => setD({ ...d, defaultMaterial: v || undefined })}
                  placeholder="Ninguno"
                  options={s.catalogs.materials.map((m) => ({ value: m.id, label: m.name }))}
                />
              </Field>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

function General() {
  const { s, act, toast, connection } = useApp()
  const st = s.settings
  const [profile, setProfile] = useState(st.profile)
  const [pwd, setPwd] = useState(false)
  const [reset, setReset] = useState(false)
  const [backing, setBacking] = useState(false)
  const size = storageEstimate(s)
  const pending = s.records.filter((r) => r.pendingSync).length + s.reprocesses.filter((r) => r.pendingSync).length
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Perfil" icon={User}>
        <div className="space-y-3">
          <Field label="Nombre">
            <input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          </Field>
          <Field label="Correo" hint="Única usuaria autorizada. No hay registro público ni gestión de roles.">
            <input className="input" value={profile.email} disabled />
          </Field>
          <Field label="Cargo">
            <input className="input" value={profile.role} onChange={(e) => setProfile({ ...profile, role: e.target.value })} />
          </Field>
          <div className="flex justify-end">
            <Button
              variant="primary"
              icon={Check}
              onClick={() => {
                act.updateSettings({ profile })
                toast({ tone: 'ok', title: 'Perfil actualizado' })
              }}
            >
              Guardar perfil
            </Button>
          </div>
        </div>
      </Card>
      <Card title="Preferencias de visualización" icon={Monitor}>
        <div className="space-y-4">
          <Field label="Formato de fecha">
            <Segmented
              value={st.dateFormat}
              onChange={(v) => act.updateSettings({ dateFormat: v })}
              options={[
                { value: 'dd/mm/aaaa', label: '31/12/2026' },
                { value: 'dd mmm aaaa', label: '31 dic 2026' },
                { value: 'aaaa-mm-dd', label: '2026-12-31' },
              ]}
            />
          </Field>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Menú lateral colapsado</p>
              <p className="text-xs text-ink-3">Solo en computador y tablet.</p>
            </div>
            <Toggle checked={st.sidebarCollapsed} onChange={(v) => act.updateSettings({ sidebarCollapsed: v })} />
          </div>
          <div className="rounded-xl bg-canvas p-3 text-xs text-ink-2">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <Palette className="h-3.5 w-3.5" />
              Identidad visual configurable
            </p>
            Los colores, el logotipo y la tipografía se definen en un único lugar (variables de tema) para incorporar la identidad oficial de VANTIA.
          </div>
        </div>
      </Card>
      <Card title="Seguridad" icon={ShieldCheck}>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Sesión activa</span>
            <Badge tone="ok">Este dispositivo</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Datos de pacientes</span>
            <Badge tone="brand">Solo nombres ficticios en la demo</Badge>
          </div>
          <Button icon={ShieldCheck} onClick={() => setPwd(true)}>
            Cambiar contraseña
          </Button>
        </div>
      </Card>
      <Card title="Copias de seguridad y almacenamiento" icon={HardDrive}>
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Última copia de seguridad</span>
            <span className="font-semibold">{fdatetime(st.lastBackup)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Almacenamiento local (IndexedDB)</span>
            <span className="font-semibold">{(size / 1024).toFixed(0)} KB</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Estado de sincronización local</span>
            {pending ? (
              <Badge tone="warn">
                <CloudUpload className="h-3 w-3" />
                {pending} pendientes
              </Badge>
            ) : (
              <Badge tone="ok">{connection === 'offline' ? 'Sin conexión · al día' : 'Sincronizado'}</Badge>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Disponible sin conexión</span>
            <span className="font-semibold">
              {s.orders.length} órdenes · {s.discs.length} discos
            </span>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              icon={Database}
              loading={backing}
              onClick={async () => {
                setBacking(true)
                await wait(1200)
                act.updateSettings({ lastBackup: new Date().toISOString().slice(0, 19) })
                setBacking(false)
                toast({ tone: 'ok', title: 'Copia de seguridad simulada completada' })
              }}
            >
              Crear copia ahora
            </Button>
            <Button variant="ghost" icon={RotateCcw} onClick={() => setReset(true)}>
              Restablecer datos de demostración
            </Button>
          </div>
        </div>
      </Card>
      <PasswordModal open={pwd} onClose={() => setPwd(false)} />
      <ConfirmDialog
        open={reset}
        onClose={() => setReset(false)}
        danger
        title="Restablecer datos de demostración"
        confirmLabel="Restablecer"
        body="Se eliminarán todas las acciones realizadas en este prototipo y se cargarán de nuevo los datos ficticios iniciales. Esta acción solo existe en la demo."
        onConfirm={() => act.resetDemo()}
      />
    </div>
  )
}

function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const [a, setA] = useState(''),
    [b, setB] = useState(''),
    [c, setC] = useState('')
  const [err, setErr] = useState('')
  React.useEffect(() => {
    if (open) {
      setA('')
      setB('')
      setC('')
      setErr('')
    }
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cambiar contraseña"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (!a) return setErr('Escribe tu contraseña actual.')
              if (b.length < 8 || !/\d/.test(b)) return setErr('La nueva contraseña debe tener al menos 8 caracteres y un número.')
              if (b !== c) return setErr('Las contraseñas no coinciden.')
              toast({ tone: 'ok', title: 'Contraseña actualizada (simulado)', body: 'En la demo se sigue usando la contraseña inicial.' })
              onClose()
            }}
          >
            Actualizar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Field label="Contraseña actual">
          <input type="password" className="input" value={a} onChange={(e) => setA(e.target.value)} />
        </Field>
        <Field label="Nueva contraseña" hint="Mínimo 8 caracteres e incluir un número.">
          <input type="password" className="input" value={b} onChange={(e) => setB(e.target.value)} />
        </Field>
        <Field label="Confirmar nueva contraseña">
          <input type="password" className="input" value={c} onChange={(e) => setC(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
