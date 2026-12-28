// ===== Ficha de un producto: una sola pantalla con doctor, técnico y público =====
import { useState } from 'react'
import { go, useApp } from '../../store/store'
import { Alert, BackButton, Button, Card, ConfirmDialog, Field, PageHeader, Select } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import {
  AUDIENCES,
  PRODUCT_CATEGORY_LABEL,
  PRODUCT_QUESTIONS_LABEL,
  audienceLabel,
  createBody,
  draftErrors,
  pendingChanges,
  productTitle,
  starsLabel,
  toDraft,
  usualQuestions,
  type ProductApi,
  type ProductCategoryApi,
  type ProductDraft,
  type ProductQuestionsApi,
} from '../../domain/productsApi'
import { SaveProductError, useCreateProduct, useProductQuery, useSaveProduct } from '../../services/queries/products'
import { NotChargedNotice } from './NotChargedNotice'
import { PriceHistory } from './PriceHistory'
import { ProductPhoto } from './ProductPhoto'
import { VersionFields } from './VersionFields'

const STARS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: starsLabel(n) }))
const CATEGORIES = Object.entries(PRODUCT_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))
const QUESTIONS = Object.entries(PRODUCT_QUESTIONS_LABEL).map(([value, label]) => ({ value, label }))

/** Mensaje de un guardado que falló: dice en qué versión, porque las demás pudieron quedar guardadas. */
function saveErrorMessage(error: unknown) {
  if (!(error instanceof SaveProductError)) return errorMessage(error)
  const where = error.audience ? `Versión ${audienceLabel(error.audience).toLowerCase()}` : 'Datos comunes'
  return `${where}: ${errorMessage(error.reason)}`
}

export function NewProductFromApi() {
  const { toast } = useApp()
  const create = useCreateProduct()
  return (
    <ProductForm
      product={null}
      saving={create.isPending}
      error={create.error}
      onSave={(draft) =>
        create.mutate(createBody(draft), {
          onSuccess: (p) => {
            toast({ tone: 'ok', title: 'Producto creado', body: 'Ya puedes subirle la foto.' })
            go('/productos/' + p.id)
          },
        })
      }
    />
  )
}

export function ProductDetailFromApi({ id }: { id: string }) {
  return (
    <QueryState query={useProductQuery(id)} loadingLabel="Cargando producto…">
      {(product) => <EditProduct product={product} />}
    </QueryState>
  )
}

function EditProduct({ product }: { product: ProductApi }) {
  const { toast } = useApp()
  const save = useSaveProduct(product.id)
  return (
    <div className="space-y-4">
      <ProductForm
        product={product}
        saving={save.isPending}
        error={save.error}
        onSave={(draft) => save.mutate(pendingChanges(draft, product), { onSuccess: () => toast({ tone: 'ok', title: 'Producto guardado' }) })}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ProductPhoto id={product.id} title={productTitle(product)} hasPhoto={product.hasPhoto} />
        <PriceHistory id={product.id} />
      </div>
    </div>
  )
}

function ProductForm({
  product,
  saving,
  error,
  onSave,
}: {
  product: ProductApi | null
  saving: boolean
  error: unknown
  onSave: (draft: ProductDraft) => void
}) {
  const [draft, setDraft] = useState(() => toDraft(product))
  // Los errores se muestran después del primer intento y desde ahí se corrigen en vivo.
  const [submitted, setSubmitted] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const errors = submitted ? draftErrors(draft, product) : {}
  const changes = product && pendingChanges(draft, product)
  const dirty = changes ? !!changes.product || changes.versions.length > 0 : JSON.stringify(draft) !== JSON.stringify(toDraft(null))
  const submit = () => {
    setSubmitted(true)
    if (Object.keys(draftErrors(draft, product)).length === 0) onSave(draft)
  }
  const back = () => go('/productos')
  return (
    <div className="anim-in space-y-4">
      <PageHeader
        back={<BackButton onClick={() => (dirty ? setLeaving(true) : back())}>Productos</BackButton>}
        title={product ? productTitle(product) : 'Nuevo producto'}
      />
      <NotChargedNotice />
      {!!error && <Alert tone="bad">{saveErrorMessage(error)}</Alert>}
      {errors.form && <Alert tone="bad">{errors.form}</Alert>}
      {Object.keys(errors).length > 0 && !errors.form && <Alert tone="bad">Revisa los campos marcados en rojo.</Alert>}
      <Card title="Datos comunes" subtitle="Valen para las tres versiones.">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Categoría" required>
            <Select
              value={draft.category}
              onChange={(v) => {
                const category = v as ProductCategoryApi
                // Uno nuevo toma las preguntas de su categoría; en uno que ya existe las cambia solo Camila.
                setDraft({ ...draft, category, ...(product ? {} : { questions: usualQuestions(category) }) })
              }}
              options={CATEGORIES}
            />
          </Field>
          <Field label="Material" error={errors.material}>
            <input className="input" value={draft.material} onChange={(e) => setDraft({ ...draft, material: e.target.value })} />
          </Field>
          <Field label="Nivel estético" hint="Las estrellas que ve el cliente.">
            <Select
              value={draft.aestheticLevel}
              onChange={(aestheticLevel) => setDraft({ ...draft, aestheticLevel })}
              options={STARS}
              placeholder="No aplica"
            />
          </Field>
        </div>
        <Field className="mt-3" label="Qué se le pregunta al cliente" hint="Al pedirlo en el catálogo." required>
          <Select value={draft.questions} onChange={(v) => setDraft({ ...draft, questions: v as ProductQuestionsApi })} options={QUESTIONS} />
        </Field>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {AUDIENCES.map((a) => (
          <VersionFields
            key={a.key}
            audience={a}
            value={draft.versions[a.key]}
            exists={!!product?.versions[a.key]}
            errors={errors}
            onChange={(patch) => setDraft((d) => ({ ...d, versions: { ...d.versions, [a.key]: { ...d.versions[a.key], ...patch } } }))}
          />
        ))}
      </div>
      {/* Siempre a la vista: la ficha es larga en el celular. Ahí queda por encima de la barra de navegación. */}
      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card md:bottom-4">
        {product && dirty && <span className="text-sm text-ink-2">Hay cambios sin guardar.</span>}
        <Button variant="primary" onClick={submit} loading={saving} disabled={!dirty}>
          {product ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        onConfirm={back}
        title="¿Salir sin guardar?"
        body="Los cambios de este producto se pierden."
        confirmLabel="Salir sin guardar"
        danger
      />
    </div>
  )
}
