// ===== Cabecera del inventario: disponibles, en utilización, retirados y por reponer =====
// La usan los dos modos: el local (datos del almacén) y el del servidor (existencias de la API).
import { Archive, Boxes, Disc3, PackageX, TriangleAlert } from 'lucide-react'
import { Kpi } from '../ui'

export interface InventoryKpiValues {
  disponibles: number
  uso: number
  retirados: number
  bajo: number
  agotado: number
}

export type KpiTarget = 'todas' | 'reponer' | 'uso' | 'retirados'

/** `k` sin definir: aún cargan o fallaron las cifras; se muestra «—». `active` dice qué KPI corresponde a la vista abierta. */
export function InventoryKpis({ k, active, onOpen }: { k?: InventoryKpiValues; active?: KpiTarget; onOpen: (t: KpiTarget) => void }) {
  const v = (n: number | undefined) => (k ? n : '—')
  const toRestock = k ? k.bajo + k.agotado : 0
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Kpi
        label="Disponibles"
        value={v(k?.disponibles)}
        icon={Boxes}
        tone="ok"
        hint="Discos nuevos en bodega"
        onClick={() => onOpen('todas')}
        active={active === 'todas'}
      />
      <Kpi
        label="En utilización"
        value={v(k?.uso)}
        icon={Disc3}
        tone="brand"
        hint="Entregados a fresado"
        onClick={() => onOpen('uso')}
        active={active === 'uso'}
      />
      <Kpi
        label="Retirados"
        value={v(k?.retirados)}
        icon={Archive}
        hint="Terminados o eliminados"
        onClick={() => onOpen('retirados')}
        active={active === 'retirados'}
      />
      <Kpi
        label="Por reponer"
        value={v(toRestock)}
        icon={k?.agotado ? PackageX : TriangleAlert}
        tone={!k ? undefined : k.agotado ? 'bad' : k.bajo ? 'warn' : 'ok'}
        hint={!k ? undefined : toRestock ? `${k.agotado} agotada(s) · ${k.bajo} stock bajo` : 'Existencias suficientes'}
        onClick={() => onOpen('reponer')}
        active={active === 'reponer'}
      />
    </div>
  )
}
