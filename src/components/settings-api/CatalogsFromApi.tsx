// ===== Configuración › Catálogos, desde el servidor =====
// Menú con los cinco catálogos que administra el backend, las referencias de disco y el stock mínimo. Nada se borra: una opción en
// uso se desactiva y se conserva en los registros existentes.
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Field, Modal, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { CATALOGS_API, catalogNameError, type CatalogKindApi } from '../../domain/catalogsApi'
import { useCatalogQuery, useCreateCatalogItem, useUpdateCatalogItem } from '../../services/queries/catalogs'
import type { CatalogOption } from '../../services/queries/inventory'
import { MinStockFromApi } from './MinStockFromApi'
import { ReferencesFromApi } from './ReferencesFromApi'
import { OptionRow } from './OptionRow'

type View = CatalogKindApi | 'references' | 'minStock'

const VIEWS: { key: View; label: string }[] = [
  ...CATALOGS_API.map((c) => ({ key: c.kind, label: c.label })),
  { key: 'references', label: 'Referencias de discos' },
  { key: 'minStock', label: 'Stock mínimo' },
]

export function CatalogsFromApi() {
  const [view, setView] = useState<View>('materials')
  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:block lg:px-0" aria-label="Catálogos">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            onClick={() => setView(v.key)}
            aria-current={view === v.key}
            className={cx(
              'flex shrink-0 items-center rounded-xl px-3 py-2 text-sm font-medium lg:w-full',
              view === v.key ? 'bg-brand text-white' : 'bg-surface text-ink-2 hover:bg-canvas lg:bg-transparent',
            )}
          >
            {v.label}
          </button>
        ))}
      </nav>
      <ViewContent view={view} />
    </div>
  )
}

function ViewContent({ view }: { view: View }) {
  if (view === 'references') return <ReferencesFromApi />
  if (view === 'minStock') return <MinStockFromApi />
  return <CatalogList key={view} kind={view} />
}

function CatalogList({ kind }: { kind: CatalogKindApi }) {
  const { toast } = useApp()
  const meta = CATALOGS_API.find((c) => c.kind === kind)!
  const query = useCatalogQuery(kind)
  const update = useUpdateCatalogItem()
  // `null` = cerrado; `{}` = nueva opción; con id = editar esa.
  const [edit, setEdit] = useState<Partial<CatalogOption> | null>(null)
  const toggle = (it: CatalogOption, active: boolean) =>
    update.mutate(
      { kind, id: it.id, active },
      {
        onSuccess: () =>
          toast({
            tone: 'ok',
            title: active ? 'Opción activada' : 'Opción desactivada',
            body: active ? undefined : 'Se conserva en los registros existentes.',
          }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo cambiar', body: errorMessage(e) }),
      },
    )
  return (
    <Card
      title={meta.label}
      subtitle={meta.hint || 'Crea, renombra o desactiva opciones. Las opciones en uso no se eliminan, solo se desactivan.'}
      action={
        <Button size="sm" variant="primary" icon={Plus} onClick={() => setEdit({})}>
          Agregar
        </Button>
      }
      pad={false}
    >
      <QueryState query={query} loadingLabel="Cargando catálogo…" emptyTitle="Sin opciones" emptyBody="Agrega la primera con «Agregar».">
        {(items) => (
          <div className="divide-y divide-line/70">
            {items.map((it) => (
              <OptionRow key={it.id} title={it.name} active={it.active} onToggle={(v) => toggle(it, v)} onEdit={() => setEdit(it)} />
            ))}
          </div>
        )}
      </QueryState>
      {edit && <CatalogItemModal kind={kind} item={edit} onClose={() => setEdit(null)} />}
    </Card>
  )
}

/** Crear o renombrar una opción. El nombre se valida aquí; el duplicado lo decide el servidor y su mensaje se muestra. */
function CatalogItemModal({ kind, item, onClose }: { kind: CatalogKindApi; item: Partial<CatalogOption>; onClose: () => void }) {
  const { toast } = useApp()
  const [name, setName] = useState(item.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const create = useCreateCatalogItem()
  const update = useUpdateCatalogItem()
  const saving = create.isPending || update.isPending
  const serverError = create.error ?? update.error
  const save = () => {
    const invalid = catalogNameError(name)
    setError(invalid)
    if (invalid) return
    const done = { onSuccess: () => (toast({ tone: 'ok', title: item.id ? 'Opción actualizada' : 'Opción creada' }), onClose()) }
    if (item.id) update.mutate({ kind, id: item.id, name: name.trim() }, done)
    else create.mutate({ kind, name: name.trim() }, done)
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={item.id ? 'Editar opción' : 'Nueva opción'}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={saving}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {serverError && <Alert tone="bad">{errorMessage(serverError)}</Alert>}
        <Field label="Nombre" error={error ?? undefined}>
          <input ref={focusOnMount} aria-label="Nombre" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
