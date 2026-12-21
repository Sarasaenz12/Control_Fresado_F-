// Fila de una opción de catálogo o de una referencia (separada para que ambas listas la usen sin importarse entre sí).
import { PencilLine } from 'lucide-react'
import { Badge, Button, Toggle, cx } from '../ui'

/** Fila de una opción: nombre, marca de desactivada, interruptor y editar. La comparten catálogos y referencias. */
export function OptionRow({
  title,
  detail,
  active,
  onToggle,
  onEdit,
}: {
  title: string
  detail?: string
  active: boolean
  onToggle: (v: boolean) => void
  onEdit: () => void
}) {
  return (
    <div data-row className={cx('flex flex-wrap items-center gap-3 px-5 py-3', !active && 'opacity-60')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {detail && <span className="block text-xs text-ink-3">{detail}</span>}
      </span>
      {!active && <Badge tone="mute">Desactivado</Badge>}
      <Toggle checked={active} label={active ? 'Desactivar' : 'Activar'} onChange={onToggle} />
      <Button size="sm" variant="ghost" icon={PencilLine} onClick={onEdit} aria-label="Editar" />
    </div>
  )
}
