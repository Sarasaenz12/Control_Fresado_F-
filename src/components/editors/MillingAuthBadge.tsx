import type { Reprocess } from '../../models/types'
import { Badge } from '../ui'

/** Insignia «Fresado autorizado / No autorizado» de un reproceso. */
export function MillingAuthBadge({ r }: { r: Reprocess }) {
  if (r.millingAuthorized === undefined) return <Badge tone="mute">Autorización sin indicar</Badge>
  return r.millingAuthorized ? <Badge tone="ok">Fresado autorizado</Badge> : <Badge tone="bad">No autorizado</Badge>
}
