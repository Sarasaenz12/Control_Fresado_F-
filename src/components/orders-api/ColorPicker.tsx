// ===== Color de un procedimiento: los colores del inventario (Configuración), o el que diga la orden =====
import { Combobox } from '../combobox'
import { matchesWords } from '../../domain/search'
import { useCatalogQuery } from '../../services/queries/catalogs'

export function ColorPicker({ label, value, onChange, error }: { label: string; value: string; onChange: (color: string) => void; error?: string }) {
  const names = (useCatalogQuery('colors').data ?? [])
    .filter((c) => c.active)
    .map((c) => c.name)
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
  // Ya elegido, la lista vuelve a mostrar todos para poder cambiarlo.
  const found = names.includes(value) ? names : names.filter((n) => matchesWords(n, value))
  return (
    <Combobox
      label={label}
      listLabel="Colores"
      text={value}
      onText={onChange}
      error={error}
      note={names.length && !found.length ? 'No está en la lista: se guarda como lo escribas.' : undefined}
      items={found.map((name) => ({ key: name, onPick: () => onChange(name), content: name }))}
    />
  )
}
