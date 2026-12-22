// ===== Productos: lista con el precio de doctor y de técnico =====
import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { go } from '../../store/store'
import { Badge, Button, Card, DataTable, Empty, PageHeader, SearchInput, Select, cx } from '../ui'
import { QueryState } from '../QueryState'
import {
  AUDIENCES,
  PRODUCT_CATEGORY_LABEL,
  filterProducts,
  priceLabel,
  productTitle,
  starsLabel,
  type ProductApi,
  type VersionApi,
} from '../../domain/productsApi'
import { useProductsQuery } from '../../services/queries/products'
import { NotChargedNotice } from './NotChargedNotice'

const CATEGORIES = Object.entries(PRODUCT_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))

const open = (p: ProductApi) => go('/productos/' + p.id)

/** Precio de una versión; apagada se ve atenuada y lo dice. */
function Price({ version }: { version: VersionApi | null }) {
  const off = version !== null && !version.active
  return (
    <span className={cx('whitespace-nowrap tabular-nums', (off || !version) && 'text-ink-3')}>
      {priceLabel(version)}
      {off && ' · apagado'}
    </span>
  )
}

const PublicBadge = ({ version }: { version: VersionApi | null }) => (version?.active ? <Badge tone="ok">Sí</Badge> : <Badge tone="mute">No</Badge>)

export function ProductsFromApi() {
  const query = useProductsQuery()
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const rows = useMemo(() => filterProducts(query.data ?? [], q, category), [query.data, q, category])
  return (
    <div className="anim-in space-y-4">
      <PageHeader
        title="Productos"
        subtitle="Lo que se ofrece a doctores, técnicos y público, con sus precios."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => go('/productos/nuevo')}>
            Nuevo producto
          </Button>
        }
      />
      <NotChargedNotice />
      <Card pad={false}>
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nombre o material" className="flex-1" />
          <Select aria-label="Categoría" className="sm:w-52" value={category} onChange={setCategory} options={CATEGORIES} placeholder="Todas las categorías" />
        </div>
        <QueryState query={query} loadingLabel="Cargando productos…" emptyTitle="Aún no hay productos" emptyBody="Crea el primero con «Nuevo producto».">
          {() => (
            <DataTable
              rows={rows}
              rowKey={(p) => p.id}
              onRow={open}
              empty={<Empty title="Ningún producto coincide" body="Cambia la búsqueda o la categoría." />}
              columns={[
                {
                  key: 'name',
                  label: 'Producto',
                  // Hay nombres de 90 letras: bajan de línea en vez de empujar los precios fuera de la tabla.
                  className: 'min-w-56 whitespace-normal',
                  render: (p) => (
                    <span>
                      <span className="block font-semibold">{productTitle(p)}</span>
                      <span className="text-xs text-ink-3">
                        {[starsLabel(p.aestheticLevel), p.material, !p.hasPhoto && 'Sin foto'].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  ),
                },
                { key: 'category', label: 'Categoría', render: (p) => PRODUCT_CATEGORY_LABEL[p.category] },
                ...AUDIENCES.filter((a) => a.priced).map((a) => ({
                  key: a.key,
                  label: a.label,
                  align: 'right' as const,
                  render: (p: ProductApi) => <Price version={p.versions[a.key]} />,
                })),
                { key: 'PUBLIC', label: 'Público', render: (p) => <PublicBadge version={p.versions.PUBLIC} /> },
              ]}
              mobileCard={(p) => (
                <div>
                  <p className="font-semibold">{productTitle(p)}</p>
                  <p className="text-xs text-ink-3">
                    {[PRODUCT_CATEGORY_LABEL[p.category], p.material, starsLabel(p.aestheticLevel)].filter(Boolean).join(' · ')}
                  </p>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    {AUDIENCES.filter((a) => a.priced).map((a) => (
                      <div key={a.key}>
                        <dt className="text-xs text-ink-3">{a.label}</dt>
                        <dd>
                          <Price version={p.versions[a.key]} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            />
          )}
        </QueryState>
      </Card>
    </div>
  )
}
