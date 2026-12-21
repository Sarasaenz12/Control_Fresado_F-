// Fila de una opción administrable (catálogo, referencia o usuario): separada para que las listas la usen sin
// importarse entre sí.
import React from 'react'
import { PencilLine } from 'lucide-react'
import { Badge, Button, Toggle, cx } from '../ui'

/**
 * Nombre, detalle, marcas, interruptor de activo y editar. Sin `onToggle` no hay interruptor (p. ej. la propia
 * cuenta); `badges` y `actions` agregan marcas y botones propios de cada lista.
 */
export function OptionRow({
  title,
  detail,
  active,
  onToggle,
  onEdit,
  badges,
  actions,
}: {
  title: string
  detail?: string
  active: boolean
  onToggle?: (v: boolean) => void
  onEdit: () => void
  badges?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div data-row className={cx('flex flex-wrap items-center gap-3 px-5 py-3', !active && 'opacity-60')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {detail && <span className="block text-xs text-ink-3">{detail}</span>}
      </span>
      {badges}
      {!active && <Badge tone="mute">Desactivado</Badge>}
      {onToggle && <Toggle checked={active} label={active ? 'Desactivar' : 'Activar'} onChange={onToggle} />}
      {actions}
      <Button size="sm" variant="ghost" icon={PencilLine} onClick={onEdit} aria-label="Editar" />
    </div>
  )
}
