// ===== Procedimiento de una orden: sale del catálogo del cliente elegido =====
// Doctores y técnicos tienen catálogos distintos. Lo que no esté en el catálogo se puede escribir igual.
import { useMemo } from 'react'
import { Combobox } from '../combobox'
import { errorMessage } from '../QueryState'
import { catalogProcedures, filterProcedures } from '../../domain/orderCatalog'
import type { ClientTypeApi } from '../../domain/clientsApi'
import { useProductsQuery } from '../../services/queries/products'

const CATALOG_LABEL: Record<ClientTypeApi, string> = { DOCTOR: 'doctores', DENTAL_TECHNICIAN: 'técnicos' }

export function ProcedurePicker({
  label,
  value,
  onChange,
  clientType,
  error,
}: {
  label: string
  value: string
  onChange: (name: string) => void
  /** Vacío = todavía no se elige el cliente. */
  clientType?: ClientTypeApi
  error?: string
}) {
  const query = useProductsQuery()
  const catalog = useMemo(() => (clientType && query.data ? catalogProcedures(query.data, clientType) : []), [query.data, clientType])
  const chosen = catalog.find((p) => p.name === value)
  // Ya elegido, la lista vuelve a mostrar todo: sirve para cambiarlo sin borrar el nombre.
  const found = chosen ? catalog : filterProcedures(catalog, value)
  const note = () => {
    if (!clientType) return 'Elige primero el cliente para ver su catálogo.'
    if (query.isError) return errorMessage(query.error)
    if (query.isSuccess && !found.length) return `No está en el catálogo de ${CATALOG_LABEL[clientType]}: se guarda como lo escribas.`
  }
  return (
    <Combobox
      label={label}
      listLabel="Procedimientos del catálogo"
      placeholder="Escribe para buscar"
      text={value}
      onText={onChange}
      error={error}
      hint={chosen?.summary}
      note={note()}
      items={found.map((p) => ({
        key: p.id,
        onPick: () => onChange(p.name),
        content: (
          <>
            <span className="block font-semibold">{p.name}</span>
            <span className="block text-xs text-ink-3">{p.summary}</span>
          </>
        ),
      }))}
    />
  )
}
