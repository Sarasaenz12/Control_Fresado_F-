import { groupCounts, type Menu, type ProductFilter } from '../domain/menus'
import type { CatalogProduct } from '../domain/products'

interface MenuFiltersProps {
  menu: Menu
  products: CatalogProduct[]
  filter: ProductFilter
  onFilter: (filter: ProductFilter) => void
}

export function MenuFilters({ menu, products, filter, onFilter }: MenuFiltersProps) {
  const chip = (group: string | null, count: number) => {
    const on = filter.group === group
    return (
      <button key={group} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => onFilter({ ...filter, group })}>
        {group ?? 'Todos'} <small>{count}</small>
      </button>
    )
  }
  return (
    <section className="controls">
      <input
        type="search"
        aria-label={menu.searchLabel}
        placeholder="Buscar corona, carilla, zirconia..."
        autoComplete="off"
        value={filter.q}
        // Al escribir se busca en todos los grupos.
        onChange={(e) => onFilter({ q: e.target.value, group: e.target.value.trim() ? null : filter.group })}
      />
      <div className="chips" role="group" aria-label="Filtrar por categoría">
        {chip(null, products.length)}
        {groupCounts(products, menu).map(({ group, count }) => chip(group, count))}
      </div>
    </section>
  )
}
