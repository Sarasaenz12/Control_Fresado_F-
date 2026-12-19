import type { Discrepancy } from '../../models/types'
import { Badge } from '../ui'

/** Estado de la discrepancia: abierta en rojo, resuelta en verde. */
export function DiscrepancyBadge({ status, dot }: { status: Discrepancy['status']; dot?: boolean }) {
  return (
    <Badge tone={status === 'abierta' ? 'bad' : 'ok'} dot={dot}>
      {status === 'abierta' ? 'Abierta' : 'Resuelta'}
    </Badge>
  )
}
