// ===== Productos: catálogo con precios por público =====
import { Tags } from 'lucide-react'
import { Empty } from '../components/ui'
import { NewProductFromApi, ProductDetailFromApi, ProductsFromApi } from '../components/products-api'
import { USE_API } from '../services/dataSource'

/** `/productos` (lista), `/productos/nuevo` y `/productos/:id` (ficha). Solo existe con el servidor. */
export function ProductsPage({ id }: { id?: string }) {
  if (!USE_API) return <Empty icon={Tags} title="Productos" body="Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api)." />
  if (id === 'nuevo') return <NewProductFromApi />
  return id ? <ProductDetailFromApi key={id} id={id} /> : <ProductsFromApi />
}
